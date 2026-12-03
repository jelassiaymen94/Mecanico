package com.mecanico.marketplace.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

/**
 * @param targetPrice optional; when set, an alert fires as soon as the price reaches or goes below it
 */
public record PriceWatchRequest(
        @NotNull Long listingId,
        @DecimalMin(value = "0.00") @Digits(integer = 10, fraction = 2) BigDecimal targetPrice
) {
}
