package com.mecanico.marketplace.notification;

import com.mecanico.marketplace.dto.DeliveryResult;
import com.mecanico.marketplace.entity.AlertChannel;
import com.mecanico.marketplace.entity.DeliveryStatus;
import com.mecanico.marketplace.entity.NotificationPreference;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Email delivery. No SMTP server is wired into the platform yet, so the email is written to the
 * service log; swapping in a real mail client only requires changing {@link #send}.
 */
@Component
public class EmailAlertSender implements AlertSender {

    private static final Logger log = LoggerFactory.getLogger(EmailAlertSender.class);

    @Override
    public AlertChannel channel() {
        return AlertChannel.EMAIL;
    }

    @Override
    public DeliveryResult deliver(NotificationPreference recipient, String subject, String message) {
        String email = recipient.getEmail();
        if (email == null || email.isBlank()) {
            return new DeliveryResult(AlertChannel.EMAIL, DeliveryStatus.SKIPPED, "No email address configured");
        }
        send(email, subject, message);
        return new DeliveryResult(AlertChannel.EMAIL, DeliveryStatus.SENT, "Email sent to " + email);
    }

    protected void send(String to, String subject, String body) {
        log.info("[email] to={} subject=\"{}\" body=\"{}\"", to, subject, body);
    }
}
