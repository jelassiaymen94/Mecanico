package com.mecanico.billing.service;

import com.mecanico.billing.dto.InvoiceResponse;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;

/**
 * Asynchronous HTML email notification service with PDF attachment support.
 * Email failures are logged as warnings and never roll back billing transactions.
 */
@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;
    private final UserContactService userContactService;
    private final InvoicePdfService invoicePdfService;

    @Value("${billing.mail.enabled:false}")
    private boolean mailEnabled;

    @Value("${billing.mail.from:noreply@mecanico.tn}")
    private String fromAddress;

    public EmailService(JavaMailSender mailSender,
                        UserContactService userContactService,
                        InvoicePdfService invoicePdfService) {
        this.mailSender = mailSender;
        this.userContactService = userContactService;
        this.invoicePdfService = invoicePdfService;
    }

    @Async
    public void sendInvoiceConfirmedEmail(InvoiceResponse invoice) {
        String ref = InvoicePdfService.formatRefCode(invoice.getId());
        String subject = "MECANICO — Facture confirmée " + ref;
        String body = buildHtml(
                "Intervention confirmée",
                "Votre facture <strong>" + ref + "</strong> a été créée/confirmée par votre mécanicien partenaire.",
                "Montant à régler : <strong>" + formatMoney(invoice.getTotal()) + " TND</strong><br/>Statut : <strong>" + invoice.getStatus() + "</strong>"
        );
        sendEmailInternal(invoice.getDriverId(), subject, body, null, null);
    }

    @Async
    public void sendInvoiceCancelledEmail(InvoiceResponse invoice) {
        String ref = InvoicePdfService.formatRefCode(invoice.getId());
        String subject = "MECANICO — Facture annulée / rejetée " + ref;
        String body = buildHtml(
                "Facture annulée",
                "Votre facture <strong>" + ref + "</strong> a été annulée ou rejetée.",
                "Montant initial : <strong>" + formatMoney(invoice.getTotal()) + " TND</strong><br/>Statut : <strong>CANCELLED</strong>"
        );
        sendEmailInternal(invoice.getDriverId(), subject, body, null, null);
    }

    @Async
    public void sendInvoicePaidEmail(InvoiceResponse invoice) {
        String ref = InvoicePdfService.formatRefCode(invoice.getId());
        String attachmentName = "Facture_" + ref + ".pdf";
        String subject = "MECANICO — Reçu de paiement " + ref;
        String body = buildHtml(
                "Merci pour votre paiement",
                "Votre paiement pour la facture <strong>" + ref + "</strong> a bien été enregistré.",
                "Montant payé : <strong>" + formatMoney(invoice.getTotal()) + " TND</strong><br/>Votre reçu officiel PDF avec QR code de vérification est joint à cet email."
        );
        byte[] pdf = null;
        try {
            pdf = invoicePdfService.generateInvoicePdf(invoice);
        } catch (Exception ex) {
            log.warn("Unable to generate PDF attachment {} for paid email: {}", attachmentName, ex.getMessage());
        }
        sendEmailInternal(invoice.getDriverId(), subject, body, attachmentName, pdf);
    }

    @Async
    public void sendInvoiceRefundedEmail(InvoiceResponse invoice) {
        String invoiceRef = InvoicePdfService.formatRefCode(invoice.getId());
        String creditNoteRef = InvoicePdfService.formatCreditNoteRefCode(invoice.getId());
        String attachmentName = "Avoir_" + creditNoteRef + ".pdf";
        String subject = "MECANICO — Avoir de remboursement " + creditNoteRef;
        String body = buildHtml(
                "Avoir de remboursement émis",
                "Un avoir <strong>" + creditNoteRef + "</strong> a été émis suite au remboursement de la facture <strong>" + invoiceRef + "</strong>.",
                "Montant remboursé : <strong>-" + formatMoney(invoice.getTotal()) + " TND</strong><br/>Votre avoir officiel PDF avec QR code est joint à cet email."
        );
        byte[] pdf = null;
        try {
            pdf = invoicePdfService.generateInvoicePdf(invoice);
        } catch (Exception ex) {
            log.warn("Unable to generate PDF attachment {} for refunded email: {}", attachmentName, ex.getMessage());
        }
        sendEmailInternal(invoice.getDriverId(), subject, body, attachmentName, pdf);
    }

    private void sendEmailInternal(Long driverId, String subject, String htmlBody,
                                   String attachmentName, byte[] attachmentBytes) {
        try {
            String recipient = userContactService.getDriverEmail(driverId);
            if (!mailEnabled) {
                log.info("[MAIL DISABLED] Would send '{}' to {} (attachment: {})",
                        subject, recipient, attachmentName != null ? attachmentName : "none");
                return;
            }

            MimeMessage message = mailSender.createMimeMessage();
            boolean multipart = attachmentName != null && attachmentBytes != null && attachmentBytes.length > 0;
            MimeMessageHelper helper = new MimeMessageHelper(message, multipart, StandardCharsets.UTF_8.name());
            helper.setFrom(fromAddress);
            helper.setTo(recipient);
            helper.setSubject(subject);
            helper.setText(htmlBody, true);

            if (multipart) {
                helper.addAttachment(attachmentName, new ByteArrayResource(attachmentBytes), "application/pdf");
            }

            mailSender.send(message);
            log.info("Email '{}' sent successfully to {}", subject, recipient);
        } catch (Exception ex) {
            log.warn("Failed to send email '{}' for driverId={}: {}", subject, driverId, ex.getMessage());
        }
    }

    private String buildHtml(String title, String lead, String details) {
        return """
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5e2dc; border-radius: 8px; overflow: hidden;">
                  <div style="background-color: #c81e1e; color: #ffffff; padding: 18px 24px;">
                    <h2 style="margin: 0; font-size: 20px;">MECANICO ASSISTANCE</h2>
                    <p style="margin: 4px 0 0; font-size: 12px; opacity: 0.9;">Plateforme d'Assistance Routière en Tunisie</p>
                  </div>
                  <div style="padding: 24px; color: #18181b;">
                    <h3 style="margin-top: 0;">%s</h3>
                    <p style="line-height: 1.5;">%s</p>
                    <div style="background-color: #f8f7f4; border-left: 4px solid #c81e1e; padding: 12px 16px; margin: 16px 0; font-size: 14px;">
                      %s
                    </div>
                    <p style="font-size: 12px; color: #64748b; margin-top: 24px;">
                      Document généré automatiquement par MECANICO Billing Service (MS6).
                    </p>
                  </div>
                </div>
                """.formatted(title, lead, details);
    }

    private String formatMoney(BigDecimal value) {
        return value != null ? String.format("%.2f", value) : "0.00";
    }
}
