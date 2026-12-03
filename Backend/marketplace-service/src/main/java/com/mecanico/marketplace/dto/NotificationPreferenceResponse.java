package com.mecanico.marketplace.dto;

import com.mecanico.marketplace.entity.NotificationPreference;

import java.math.BigDecimal;
import java.time.Instant;

public record NotificationPreferenceResponse(
        String userId,
        boolean enabled,
        boolean priceDropAlerts,
        boolean priceIncreaseAlerts,
        BigDecimal minChangePercent,
        boolean inAppEnabled,
        boolean emailEnabled,
        String email,
        Instant updatedAt
) {
    public static NotificationPreferenceResponse from(NotificationPreference preference) {
        return new NotificationPreferenceResponse(
                preference.getUserId(),
                preference.isEnabled(),
                preference.isPriceDropAlerts(),
                preference.isPriceIncreaseAlerts(),
                preference.getMinChangePercent(),
                preference.isInAppEnabled(),
                preference.isEmailEnabled(),
                preference.getEmail(),
                preference.getUpdatedAt()
        );
    }
}
