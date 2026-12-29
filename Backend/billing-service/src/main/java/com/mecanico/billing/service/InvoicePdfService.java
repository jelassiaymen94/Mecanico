package com.mecanico.billing.service;

import com.lowagie.text.*;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.mecanico.billing.dto.InvoiceResponse;
import com.mecanico.billing.dto.SubscriptionResponse;
import com.mecanico.billing.entity.InvoiceStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.time.format.DateTimeFormatter;

@Service
public class InvoicePdfService {

    private static final Logger log = LoggerFactory.getLogger(InvoicePdfService.class);

    private static final Color CRIMSON = new Color(200, 30, 30);
    private static final Color DARK_INK = new Color(24, 24, 27);
    private static final Color MUTED_SLATE = new Color(100, 116, 139);
    private static final Color LIGHT_BG = new Color(248, 247, 244);
    private static final Color REFUND_BG = new Color(254, 242, 242);
    private static final Color BORDER_GRAY = new Color(229, 226, 220);

    private static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    private final QrCodeService qrCodeService;
    private final UserContactService userContactService;
    private final ProviderContactService providerContactService;

    public InvoicePdfService(QrCodeService qrCodeService,
                             UserContactService userContactService,
                             ProviderContactService providerContactService) {
        this.qrCodeService = qrCodeService;
        this.userContactService = userContactService;
        this.providerContactService = providerContactService;
    }

    public byte[] generateInvoicePdf(InvoiceResponse invoice) {
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            Document document = new Document(PageSize.A4, 40, 40, 40, 40);
            PdfWriter.getInstance(document, baos);
            document.open();

            boolean isCreditNote = invoice.getStatus() == InvoiceStatus.REFUNDED;

            Font brandFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 20, CRIMSON);
            Font subtitleFont = FontFactory.getFont(FontFactory.HELVETICA, 9, MUTED_SLATE);
            Font headingFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 13, DARK_INK);
            Font labelFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, MUTED_SLATE);
            Font valueFont = FontFactory.getFont(FontFactory.HELVETICA, 10, DARK_INK);
            Font boldValueFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, DARK_INK);
            Font totalFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 13, CRIMSON);
            Font captionFont = FontFactory.getFont(FontFactory.HELVETICA_OBLIQUE, 8, MUTED_SLATE);

            String invoiceRefCode = formatRefCode(invoice.getId());
            String docRefCode = isCreditNote ? formatCreditNoteRefCode(invoice.getId()) : invoiceRefCode;

            // Top Header Table
            PdfPTable headerTable = new PdfPTable(2);
            headerTable.setWidthPercentage(100);
            headerTable.setWidths(new float[]{58f, 42f});

            PdfPCell leftHeader = new PdfPCell();
            leftHeader.setBorder(Rectangle.NO_BORDER);
            leftHeader.addElement(new Paragraph("MECANICO ASSISTANCE", brandFont));
            leftHeader.addElement(new Paragraph("Plateforme d'Assistance Routière en Tunisie", subtitleFont));
            headerTable.addCell(leftHeader);

            PdfPCell rightHeader = new PdfPCell();
            rightHeader.setBorder(Rectangle.NO_BORDER);
            rightHeader.setHorizontalAlignment(Element.ALIGN_RIGHT);
            Paragraph pRef = new Paragraph(isCreditNote ? "AVOIR / REMBOURSEMENT" : "REÇU OFFICIEL",
                    FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, isCreditNote ? CRIMSON : MUTED_SLATE));
            pRef.setAlignment(Element.ALIGN_RIGHT);
            Paragraph pNum = new Paragraph(docRefCode, headingFont);
            pNum.setAlignment(Element.ALIGN_RIGHT);
            rightHeader.addElement(pRef);
            rightHeader.addElement(pNum);
            if (isCreditNote) {
                Paragraph pOrigRef = new Paragraph("Facture d'origine : " + invoiceRefCode, subtitleFont);
                pOrigRef.setAlignment(Element.ALIGN_RIGHT);
                rightHeader.addElement(pOrigRef);
            }
            Paragraph pStatus = new Paragraph("Statut : " + invoice.getStatus(), boldValueFont);
            pStatus.setAlignment(Element.ALIGN_RIGHT);
            rightHeader.addElement(pStatus);
            headerTable.addCell(rightHeader);

            document.add(headerTable);
            document.add(new Paragraph(" "));

            if (isCreditNote) {
                PdfPTable banner = new PdfPTable(1);
                banner.setWidthPercentage(100);
                banner.setSpacingAfter(10f);
                PdfPCell bannerCell = new PdfPCell(new Phrase(
                        "Avoir de remboursement émis en annulation financière de la facture " + invoiceRefCode + ".",
                        FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, CRIMSON)
                ));
                bannerCell.setBackgroundColor(REFUND_BG);
                bannerCell.setBorderColor(CRIMSON);
                bannerCell.setPadding(8f);
                banner.addCell(bannerCell);
                document.add(banner);
            }

            // Metadata Box
            PdfPTable metaTable = new PdfPTable(2);
            metaTable.setWidthPercentage(100);
            metaTable.setSpacingBefore(6f);
            metaTable.setSpacingAfter(14f);

            addMetaCell(metaTable, "Conducteur", getClientName(invoice.getDriverId()), labelFont, boldValueFont);
            addMetaCell(metaTable, "Garage Partenaire", getGarageName(invoice.getProviderId()), labelFont, boldValueFont);
            addMetaCell(metaTable, "Date d'émission", invoice.getCreatedAt() != null ? invoice.getCreatedAt().format(FMT) : "-", labelFont, valueFont);
            addMetaCell(metaTable, isCreditNote ? "Date de règlement initial" : "Date de règlement",
                    invoice.getPaidAt() != null ? invoice.getPaidAt().format(FMT) : "Non réglée", labelFont, valueFont);
            addMetaCell(metaTable, "Type de prestation", invoice.getQuote() != null ? formatService(invoice.getQuote().getServiceType().name()) : "Assistance Routière", labelFont, boldValueFont);
            addMetaCell(metaTable, "Distance / Urgence", invoice.getQuote() != null ? invoice.getQuote().getDistanceKm() + " km (" + invoice.getQuote().getUrgency() + ")" : "-", labelFont, valueFont);

            document.add(metaTable);

            // Financial Breakdown Table
            Paragraph sectionTitle = new Paragraph(
                    isCreditNote ? "Détail de l'Avoir de Remboursement" : "Détail de la Facturation",
                    headingFont);
            sectionTitle.setSpacingAfter(8f);
            document.add(sectionTitle);

            PdfPTable ledgerTable = new PdfPTable(2);
            ledgerTable.setWidthPercentage(100);
            ledgerTable.setWidths(new float[]{70f, 30f});

            addLedgerHeader(ledgerTable, "Description", "Montant (TND)", labelFont);
            if (isCreditNote) {
                addLedgerRow(ledgerTable, "Montant initial facturé (" + invoiceRefCode + ")",
                        formatSignedNegative(invoice.getSubtotal()), valueFont, false);
                BigDecimal discount = invoice.getDiscountAmount() != null ? invoice.getDiscountAmount() : BigDecimal.ZERO;
                if (discount.compareTo(BigDecimal.ZERO) > 0) {
                    addLedgerRow(ledgerTable, "Remise appliquée (" + invoice.getDiscountPercent() + "%)",
                            formatMoney(discount), valueFont, false);
                }
                addLedgerRow(ledgerTable, "Total Remboursé au Conducteur (Avoir TTC)",
                        formatSignedNegative(invoice.getTotal()), totalFont, true);
            } else {
                addLedgerRow(ledgerTable, "Sous-total prestation", formatMoney(invoice.getSubtotal()), valueFont, false);

                BigDecimal discount = invoice.getDiscountAmount() != null ? invoice.getDiscountAmount() : BigDecimal.ZERO;
                if (discount.compareTo(BigDecimal.ZERO) > 0) {
                    addLedgerRow(ledgerTable, "Remise Abonnement / Fidélité (" + invoice.getDiscountPercent() + "%)",
                            "-" + formatMoney(discount), valueFont, false);
                }

                addLedgerRow(ledgerTable, "Total Conducteur TTC", formatMoney(invoice.getTotal()), totalFont, true);
            }
            document.add(ledgerTable);

            document.add(new Paragraph(" "));

            // Platform Commission & Provider Payout Table
            Paragraph payoutTitle = new Paragraph(
                    isCreditNote ? "Régularisation Commission & Prestataire" : "Ventilation Plateforme & Prestataire",
                    headingFont);
            payoutTitle.setSpacingAfter(8f);
            document.add(payoutTitle);

            PdfPTable splitTable = new PdfPTable(2);
            splitTable.setWidthPercentage(100);
            splitTable.setWidths(new float[]{70f, 30f});

            if (isCreditNote) {
                addLedgerRow(splitTable, "Avoir Commission Plateforme MECANICO (10%)",
                        formatSignedNegative(invoice.getCommissionAmount()), valueFont, false);
                addLedgerRow(splitTable, "Régularisation Net Prestataire",
                        formatSignedNegative(invoice.getProviderPayout()), boldValueFont, true);
            } else {
                addLedgerRow(splitTable, "Commission Plateforme MECANICO (10%)",
                        formatMoney(invoice.getCommissionAmount()), valueFont, false);
                addLedgerRow(splitTable, "Net Reversé au Prestataire",
                        formatMoney(invoice.getProviderPayout()), boldValueFont, true);
            }
            document.add(splitTable);

            document.add(new Paragraph(" "));

            // Footer with QR Code verification block at bottom-right
            PdfPTable footerTable = new PdfPTable(2);
            footerTable.setWidthPercentage(100);
            footerTable.setWidths(new float[]{72f, 28f});
            footerTable.setSpacingBefore(20f);

            PdfPCell infoCell = new PdfPCell();
            infoCell.setBorder(Rectangle.NO_BORDER);
            infoCell.setVerticalAlignment(Element.ALIGN_BOTTOM);
            infoCell.addElement(new Paragraph(
                    "Document généré automatiquement par MECANICO Assistance — Facturation certifiée.",
                    subtitleFont));
            infoCell.addElement(new Paragraph("Référence vérifiable : " + docRefCode, captionFont));
            footerTable.addCell(infoCell);

            PdfPCell qrCell = new PdfPCell();
            qrCell.setBorder(Rectangle.NO_BORDER);
            qrCell.setHorizontalAlignment(Element.ALIGN_RIGHT);
            qrCell.setVerticalAlignment(Element.ALIGN_BOTTOM);
            try {
                byte[] qrBytes = qrCodeService.generateInvoiceQrCode(invoice.getId(), docRefCode);
                Image qrImage = Image.getInstance(qrBytes);
                qrImage.scaleToFit(90f, 90f);
                qrImage.setAlignment(Element.ALIGN_RIGHT);
                qrCell.addElement(qrImage);
                Paragraph qrCaption = new Paragraph("Scannez pour vérifier l'authenticité", captionFont);
                qrCaption.setAlignment(Element.ALIGN_RIGHT);
                qrCell.addElement(qrCaption);
            } catch (Exception qrEx) {
                log.warn("Impossible d'intégrer le QR code dans le PDF {} : {}", docRefCode, qrEx.getMessage());
            }
            footerTable.addCell(qrCell);

            document.add(footerTable);

            document.close();
            return baos.toByteArray();
        } catch (Exception ex) {
            throw new IllegalStateException("Erreur lors de la génération du PDF pour la facture " + invoice.getId(), ex);
        }
    }

    public static String formatRefCode(Long id) {
        long safeId = id != null ? id : 0L;
        return String.format("FAC-2026-%03d", safeId);
    }

    public static String formatCreditNoteRefCode(Long id) {
        long safeId = id != null ? id : 0L;
        return String.format("AV-2026-%03d", safeId);
    }

    public static String formatSubscriptionRefCode(Long id) {
        long safeId = id != null ? id : 0L;
        return String.format("SUB-2026-%03d", safeId);
    }

    public byte[] generateSubscriptionReceiptPdf(SubscriptionResponse sub) {
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            Document document = new Document(PageSize.A4, 40, 40, 40, 40);
            PdfWriter.getInstance(document, baos);
            document.open();

            Font brandFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 20, CRIMSON);
            Font subtitleFont = FontFactory.getFont(FontFactory.HELVETICA, 9, MUTED_SLATE);
            Font headingFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 13, DARK_INK);
            Font labelFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, MUTED_SLATE);
            Font valueFont = FontFactory.getFont(FontFactory.HELVETICA, 10, DARK_INK);
            Font boldValueFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, DARK_INK);
            Font totalFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 13, CRIMSON);
            Font captionFont = FontFactory.getFont(FontFactory.HELVETICA_OBLIQUE, 8, MUTED_SLATE);

            String refCode = formatSubscriptionRefCode(sub.getId());

            PdfPTable headerTable = new PdfPTable(2);
            headerTable.setWidthPercentage(100);
            headerTable.setWidths(new float[]{58f, 42f});

            PdfPCell leftHeader = new PdfPCell();
            leftHeader.setBorder(Rectangle.NO_BORDER);
            leftHeader.addElement(new Paragraph("MECANICO ASSISTANCE", brandFont));
            leftHeader.addElement(new Paragraph("Abonnement Roadside Pass — Tunisie", subtitleFont));
            headerTable.addCell(leftHeader);

            PdfPCell rightHeader = new PdfPCell();
            rightHeader.setBorder(Rectangle.NO_BORDER);
            rightHeader.setHorizontalAlignment(Element.ALIGN_RIGHT);
            Paragraph pRef = new Paragraph("REÇU ABONNEMENT", labelFont);
            pRef.setAlignment(Element.ALIGN_RIGHT);
            Paragraph pNum = new Paragraph(refCode, headingFont);
            pNum.setAlignment(Element.ALIGN_RIGHT);
            Paragraph pStatus = new Paragraph("Statut : PAID", boldValueFont);
            pStatus.setAlignment(Element.ALIGN_RIGHT);
            rightHeader.addElement(pRef);
            rightHeader.addElement(pNum);
            rightHeader.addElement(pStatus);
            headerTable.addCell(rightHeader);
            document.add(headerTable);
            document.add(new Paragraph(" "));

            String paymentDisplay = formatPaymentDisplay(sub.getPaymentMethod(), sub.getCardLast4());
            PdfPTable metaTable = new PdfPTable(2);
            metaTable.setWidthPercentage(100);
            metaTable.setSpacingBefore(6f);
            metaTable.setSpacingAfter(14f);

            addMetaCell(metaTable, "Conducteur", getClientName(sub.getUserId()), labelFont, boldValueFont);
            addMetaCell(metaTable, "Plan Activé", "Pass " + sub.getPlan() + " (-" + sub.getDiscountPercent() + "%)", labelFont, boldValueFont);
            addMetaCell(metaTable, "Date de début", sub.getStartDate() != null ? sub.getStartDate().toString() : "-", labelFont, valueFont);
            addMetaCell(metaTable, "Date d'expiration", sub.getEndDate() != null ? sub.getEndDate().toString() : "-", labelFont, valueFont);
            addMetaCell(metaTable, "Moyen de paiement", paymentDisplay, labelFont, boldValueFont);
            addMetaCell(metaTable, "Points restants", (sub.getRemainingPoints() != null ? sub.getRemainingPoints() : 0) + " pts", labelFont, boldValueFont);
            document.add(metaTable);

            Paragraph sectionTitle = new Paragraph("Détail du Paiement Abonnement", headingFont);
            sectionTitle.setSpacingAfter(8f);
            document.add(sectionTitle);

            PdfPTable ledgerTable = new PdfPTable(2);
            ledgerTable.setWidthPercentage(100);
            ledgerTable.setWidths(new float[]{70f, 30f});

            addLedgerHeader(ledgerTable, "Description", "Montant (TND)", labelFont);
            addLedgerRow(ledgerTable, "Abonnement mensuel Pass " + sub.getPlan() + " (1 mois complet)",
                    formatMoney(sub.getOriginalFee() != null ? sub.getOriginalFee() : sub.getMonthlyFee()), valueFont, false);

            BigDecimal ptsDisc = sub.getPointsDiscount() != null ? sub.getPointsDiscount() : BigDecimal.ZERO;
            if (ptsDisc.compareTo(BigDecimal.ZERO) > 0) {
                addLedgerRow(ledgerTable, "Remise Points Fidélité (" + (sub.getPointsRedeemed() != null ? sub.getPointsRedeemed() : 0) + " pts)",
                        "-" + formatMoney(ptsDisc), valueFont, false);
            }

            addLedgerRow(ledgerTable, "Total Payé TTC",
                    formatMoney(sub.getFinalAmount() != null ? sub.getFinalAmount() : sub.getMonthlyFee()), totalFont, true);
            document.add(ledgerTable);

            PdfPTable footerTable = new PdfPTable(2);
            footerTable.setWidthPercentage(100);
            footerTable.setWidths(new float[]{72f, 28f});
            footerTable.setSpacingBefore(24f);

            PdfPCell infoCell = new PdfPCell();
            infoCell.setBorder(Rectangle.NO_BORDER);
            infoCell.setVerticalAlignment(Element.ALIGN_BOTTOM);
            infoCell.addElement(new Paragraph("Document généré automatiquement par MECANICO Assistance — Facturation certifiée.", subtitleFont));
            infoCell.addElement(new Paragraph("Seuls les 4 derniers chiffres de la carte sont enregistrés (aucun CVV ni numéro complet).", captionFont));
            footerTable.addCell(infoCell);

            PdfPCell qrCell = new PdfPCell();
            qrCell.setBorder(Rectangle.NO_BORDER);
            qrCell.setHorizontalAlignment(Element.ALIGN_RIGHT);
            try {
                byte[] qrBytes = qrCodeService.generateQrCodePng("MECANICO:" + refCode + ":" + sub.getPlan() + ":" + sub.getEndDate(), 160, 160);
                Image qrImage = Image.getInstance(qrBytes);
                qrImage.scaleToFit(85f, 85f);
                qrImage.setAlignment(Element.ALIGN_RIGHT);
                qrCell.addElement(qrImage);
            } catch (Exception qrEx) {
                log.warn("Unable to embed QR in subscription receipt {}: {}", refCode, qrEx.getMessage());
            }
            footerTable.addCell(qrCell);
            document.add(footerTable);

            document.close();
            return baos.toByteArray();
        } catch (Exception ex) {
            throw new IllegalStateException("Erreur lors de la génération du reçu PDF abonnement " + sub.getId(), ex);
        }
    }

    private String formatPaymentDisplay(String method, String cardLast4) {
        String label = switch (method != null ? method.toUpperCase() : "FREE") {
            case "EDINAR" -> "e-Dinar";
            case "ZITOUNA" -> "Banque Zitouna";
            case "BH" -> "BH Bank";
            case "BNA" -> "BNA Bank";
            case "VISA_MASTERCARD" -> "Visa / Mastercard";
            case "ADMIN_OVERRIDE" -> "Admin Override";
            case "POINTS" -> "Points Fidélité";
            default -> method != null ? method : "Gratuit";
        };
        return (cardLast4 != null && !cardLast4.isBlank()) ? label + " — **** " + cardLast4 : label;
    }

    private void addMetaCell(PdfPTable table, String label, String value, Font labelFont, Font valFont) {
        PdfPCell cell = new PdfPCell();
        cell.setBackgroundColor(LIGHT_BG);
        cell.setBorderColor(BORDER_GRAY);
        cell.setPadding(8f);
        cell.addElement(new Paragraph(label.toUpperCase(), labelFont));
        cell.addElement(new Paragraph(value, valFont));
        table.addCell(cell);
    }

    private void addLedgerHeader(PdfPTable table, String col1, String col2, Font font) {
        PdfPCell c1 = new PdfPCell(new Phrase(col1, font));
        c1.setBackgroundColor(LIGHT_BG);
        c1.setBorderColor(BORDER_GRAY);
        c1.setPadding(8f);
        table.addCell(c1);

        PdfPCell c2 = new PdfPCell(new Phrase(col2, font));
        c2.setBackgroundColor(LIGHT_BG);
        c2.setBorderColor(BORDER_GRAY);
        c2.setPadding(8f);
        c2.setHorizontalAlignment(Element.ALIGN_RIGHT);
        table.addCell(c2);
    }

    private void addLedgerRow(PdfPTable table, String label, String amount, Font font, boolean highlight) {
        PdfPCell c1 = new PdfPCell(new Phrase(label, font));
        c1.setBorderColor(BORDER_GRAY);
        c1.setPadding(8f);
        if (highlight) c1.setBackgroundColor(LIGHT_BG);
        table.addCell(c1);

        PdfPCell c2 = new PdfPCell(new Phrase(amount + " TND", font));
        c2.setBorderColor(BORDER_GRAY);
        c2.setPadding(8f);
        c2.setHorizontalAlignment(Element.ALIGN_RIGHT);
        if (highlight) c2.setBackgroundColor(LIGHT_BG);
        table.addCell(c2);
    }

    private String formatMoney(BigDecimal value) {
        return value != null ? String.format("%.2f", value) : "0.00";
    }

    private String formatSignedNegative(BigDecimal value) {
        BigDecimal abs = value != null ? value.abs() : BigDecimal.ZERO;
        return String.format("-%.2f", abs);
    }

    private String getClientName(Long driverId) {
        return userContactService.getDriverFullName(driverId);
    }

    private String getGarageName(Long providerId) {
        return providerContactService.getProviderName(providerId);
    }

    private String formatService(String type) {
        return switch (type) {
            case "TOW" -> "Remorquage & Évacuation sur Plateau";
            case "MECHANIC" -> "Dépannage Batterie & Mécanique";
            case "FUEL" -> "Livraison Urgente Carburant";
            case "EV_CHARGING" -> "Recharge Mobile Véhicule Électrique";
            case "PARKING" -> "Gardiennage Sécurisé";
            default -> type;
        };
    }
}
