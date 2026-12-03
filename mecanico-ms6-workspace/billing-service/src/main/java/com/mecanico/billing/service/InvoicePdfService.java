package com.mecanico.billing.service;

import com.lowagie.text.*;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.mecanico.billing.dto.InvoiceResponse;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.time.format.DateTimeFormatter;

@Service
public class InvoicePdfService {

    private static final Color CRIMSON = new Color(200, 30, 30);
    private static final Color DARK_INK = new Color(24, 24, 27);
    private static final Color MUTED_SLATE = new Color(100, 116, 139);
    private static final Color LIGHT_BG = new Color(248, 247, 244);
    private static final Color BORDER_GRAY = new Color(229, 226, 220);

    private static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    public byte[] generateInvoicePdf(InvoiceResponse invoice) {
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

            String refCode = formatRefCode(invoice.getId());

            // Top Header Table
            PdfPTable headerTable = new PdfPTable(2);
            headerTable.setWidthPercentage(100);
            headerTable.setWidths(new float[]{60f, 40f});

            PdfPCell leftHeader = new PdfPCell();
            leftHeader.setBorder(Rectangle.NO_BORDER);
            leftHeader.addElement(new Paragraph("MECANICO ASSISTANCE", brandFont));
            leftHeader.addElement(new Paragraph("Plateforme d'Assistance Routière en Tunisie", subtitleFont));
            headerTable.addCell(leftHeader);

            PdfPCell rightHeader = new PdfPCell();
            rightHeader.setBorder(Rectangle.NO_BORDER);
            rightHeader.setHorizontalAlignment(Element.ALIGN_RIGHT);
            Paragraph pRef = new Paragraph("REÇU OFFICIEL", labelFont);
            pRef.setAlignment(Element.ALIGN_RIGHT);
            Paragraph pNum = new Paragraph(refCode, headingFont);
            pNum.setAlignment(Element.ALIGN_RIGHT);
            Paragraph pStatus = new Paragraph("Statut : " + invoice.getStatus(), boldValueFont);
            pStatus.setAlignment(Element.ALIGN_RIGHT);
            rightHeader.addElement(pRef);
            rightHeader.addElement(pNum);
            rightHeader.addElement(pStatus);
            headerTable.addCell(rightHeader);

            document.add(headerTable);
            document.add(new Paragraph(" "));

            // Metadata Box
            PdfPTable metaTable = new PdfPTable(2);
            metaTable.setWidthPercentage(100);
            metaTable.setSpacingBefore(6f);
            metaTable.setSpacingAfter(14f);

            addMetaCell(metaTable, "Conducteur", getClientName(invoice.getDriverId()), labelFont, boldValueFont);
            addMetaCell(metaTable, "Garage Partenaire", getGarageName(invoice.getProviderId()), labelFont, boldValueFont);
            addMetaCell(metaTable, "Date d'émission", invoice.getCreatedAt() != null ? invoice.getCreatedAt().format(FMT) : "-", labelFont, valueFont);
            addMetaCell(metaTable, "Date de règlement", invoice.getPaidAt() != null ? invoice.getPaidAt().format(FMT) : "Non réglée", labelFont, valueFont);
            addMetaCell(metaTable, "Type de prestation", invoice.getQuote() != null ? formatService(invoice.getQuote().getServiceType().name()) : "Assistance Routière", labelFont, boldValueFont);
            addMetaCell(metaTable, "Distance / Urgence", invoice.getQuote() != null ? invoice.getQuote().getDistanceKm() + " km (" + invoice.getQuote().getUrgency() + ")" : "-", labelFont, valueFont);

            document.add(metaTable);

            // Financial Breakdown Table
            Paragraph sectionTitle = new Paragraph("Détail de la Facturation", headingFont);
            sectionTitle.setSpacingAfter(8f);
            document.add(sectionTitle);

            PdfPTable ledgerTable = new PdfPTable(2);
            ledgerTable.setWidthPercentage(100);
            ledgerTable.setWidths(new float[]{70f, 30f});

            addLedgerHeader(ledgerTable, "Description", "Montant (TND)", labelFont);
            addLedgerRow(ledgerTable, "Sous-total prestation", formatMoney(invoice.getSubtotal()), valueFont, false);

            BigDecimal discount = invoice.getDiscountAmount() != null ? invoice.getDiscountAmount() : BigDecimal.ZERO;
            if (discount.compareTo(BigDecimal.ZERO) > 0) {
                addLedgerRow(ledgerTable, "Remise Abonnement Pass (" + invoice.getDiscountPercent() + "%)", "-" + formatMoney(discount), valueFont, false);
            }

            addLedgerRow(ledgerTable, "Total Conducteur TTC", formatMoney(invoice.getTotal()), totalFont, true);
            document.add(ledgerTable);

            document.add(new Paragraph(" "));

            // Platform Commission & Provider Payout Table
            Paragraph payoutTitle = new Paragraph("Ventilation Plateforme & Prestataire", headingFont);
            payoutTitle.setSpacingAfter(8f);
            document.add(payoutTitle);

            PdfPTable splitTable = new PdfPTable(2);
            splitTable.setWidthPercentage(100);
            splitTable.setWidths(new float[]{70f, 30f});

            addLedgerRow(splitTable, "Commission Plateforme MECANICO (10%)", formatMoney(invoice.getCommissionAmount()), valueFont, false);
            addLedgerRow(splitTable, "Net Reversé au Prestataire", formatMoney(invoice.getProviderPayout()), boldValueFont, true);
            document.add(splitTable);

            document.add(new Paragraph(" "));
            Paragraph footer = new Paragraph("Document généré automatiquement par MECANICO Assistance — Facturation certifiée.", subtitleFont);
            footer.setAlignment(Element.ALIGN_CENTER);
            footer.setSpacingBefore(24f);
            document.add(footer);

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

    private String getClientName(Long driverId) {
        if (driverId == null) return "Conducteur MECANICO";
        if (driverId == 1L) return "Ahmed Ben Ali";
        if (driverId == 2L) return "Sami Ben Ali";
        return "Conducteur #" + driverId;
    }

    private String getGarageName(Long providerId) {
        if (providerId == null) return "Garage Partenaire Agréé";
        if (providerId == 101L) return "Garage Express Tunis — Charguia 2";
        if (providerId == 102L) return "SOS Remorquage Ariana — Ariana Ville";
        return "Garage #" + providerId;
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
