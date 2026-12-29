package com.mecanico.marketplace.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

/**
 * Best-effort email sender.
 *
 * Emails are sent synchronously through the configured SMTP server (Mailpit in local dev).
 * A mail failure must never break the business operation, so errors are only logged.
 */
@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;
    private final boolean enabled;
    private final String from;

    public EmailService(
            JavaMailSender mailSender,
            @Value("${app.mail.enabled:true}") boolean enabled,
            @Value("${app.mail.from:no-reply@mecanico.tn}") String from
    ) {
        this.mailSender = mailSender;
        this.enabled = enabled;
        this.from = from;
    }

    public boolean send(String to, String subject, String body) {
        if (to == null || to.isBlank()) {
            log.debug("No recipient email for '{}' - email skipped", subject);
            return false;
        }
        if (!enabled) {
            log.info("Email sending disabled - skipped '{}' to {}", subject, to);
            return false;
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(to.trim());
        message.setSubject(subject);
        message.setText(body);

        try {
            mailSender.send(message);
            log.info("Email '{}' sent to {}", subject, to);
            return true;
        } catch (MailException exception) {
            log.warn("Could not send email '{}' to {}: {}", subject, to, exception.getMessage());
            return false;
        }
    }
}
