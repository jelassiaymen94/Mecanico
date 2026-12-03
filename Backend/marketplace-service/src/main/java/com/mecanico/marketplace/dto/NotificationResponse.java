package com.mecanico.marketplace.dto;

import com.mecanico.marketplace.entity.AlertChannel;
import com.mecanico.marketplace.entity.AlertType;
import com.mecanico.marketplace.entity.DeliveryStatus;
import com.mecanico.marketplace.entity.Notification;

import java.math.BigDecimal;
import java.time.Instant;

public record NotificationResponse(
        Long id,
        String userId,
        Long listingId,
        AlertType type,
        AlertChannel channel,
        DeliveryStatus status,
        String message,
        BigDecimal oldPrice,
        BigDecimal newPrice,
        boolean read,
        Instant createdAt
) {
    public static NotificationResponse from(Notification notification) {
        return new NotificationResponse(
                notification.getId(),
                notification.getUserId(),
                notification.getListingId(),
                notification.getType(),
                notification.getChannel(),
                notification.getStatus(),
                notification.getMessage(),
                notification.getOldPrice(),
                notification.getNewPrice(),
                notification.isRead(),
                notification.getCreatedAt()
        );
    }
}
