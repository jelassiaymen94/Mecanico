package com.mecanico.marketplace.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record NotificationPreferenceRequest(
        @NotNull Boolean enabled,
        @NotNull Boolean priceDropAlerts,
        @NotNull Boolean priceIncreaseAlerts,
        @NotNull @DecimalMin(value = "0.00") @DecimalMax(value = "100.00") @Digits(integer = 3, fraction = 2)
        BigDecimal minChangePercent,
        @NotNull Boolean inAppEnabled,
        @NotNull Boolean emailEnabled,
        @Email @Size(max = 180) String email
) {
}
