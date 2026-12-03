package com.mecanico.marketplace.notification;

import com.mecanico.marketplace.dto.DeliveryResult;
import com.mecanico.marketplace.entity.AlertChannel;
import com.mecanico.marketplace.entity.NotificationPreference;

/**
 * A delivery method for alerts. Add a new channel by implementing this interface as a Spring bean.
 */
public interface AlertSender {

    AlertChannel channel();

    DeliveryResult deliver(NotificationPreference recipient, String subject, String message);
}
