package com.mecanico.marketplace.notification;

import com.mecanico.marketplace.dto.DeliveryResult;
import com.mecanico.marketplace.entity.AlertChannel;
import com.mecanico.marketplace.entity.DeliveryStatus;
import com.mecanico.marketplace.entity.NotificationPreference;
import org.springframework.stereotype.Component;

/**
 * In-app alerts are delivered by being stored in the user's inbox, so there is nothing else to do here.
 */
@Component
public class InAppAlertSender implements AlertSender {

    @Override
    public AlertChannel channel() {
        return AlertChannel.IN_APP;
    }

    @Override
    public DeliveryResult deliver(NotificationPreference recipient, String subject, String message) {
        return new DeliveryResult(AlertChannel.IN_APP, DeliveryStatus.SENT, "Stored in the in-app inbox");
    }
}
