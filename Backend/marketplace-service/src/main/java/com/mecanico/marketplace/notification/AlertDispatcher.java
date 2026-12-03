package com.mecanico.marketplace.notification;

import com.mecanico.marketplace.dto.DeliveryResult;
import com.mecanico.marketplace.entity.AlertChannel;
import com.mecanico.marketplace.entity.DeliveryStatus;
import com.mecanico.marketplace.entity.NotificationPreference;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * Routes a message to the sender of a channel and turns any sender error into a FAILED result,
 * so one broken channel never blocks the others.
 */
@Component
public class AlertDispatcher {

    private static final Logger log = LoggerFactory.getLogger(AlertDispatcher.class);

    private final Map<AlertChannel, AlertSender> senders = new EnumMap<>(AlertChannel.class);

    public AlertDispatcher(List<AlertSender> senders) {
        senders.forEach(sender -> this.senders.put(sender.channel(), sender));
    }

    public DeliveryResult dispatch(AlertChannel channel, NotificationPreference recipient, String subject, String message) {
        AlertSender sender = senders.get(channel);
        if (sender == null) {
            return new DeliveryResult(channel, DeliveryStatus.SKIPPED, "Channel not supported");
        }
        try {
            return sender.deliver(recipient, subject, message);
        } catch (RuntimeException exception) {
            log.warn("Delivery on {} failed for user {}", channel, recipient.getUserId(), exception);
            return new DeliveryResult(channel, DeliveryStatus.FAILED, "Delivery failed");
        }
    }
}
