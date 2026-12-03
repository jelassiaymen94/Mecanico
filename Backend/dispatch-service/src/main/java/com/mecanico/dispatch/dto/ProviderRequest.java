package com.mecanico.dispatch.dto;

import com.mecanico.dispatch.entity.ProviderStatus;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record ProviderRequest(
        @NotBlank @Size(max = 120) String name,
        @NotBlank @Size(max = 30) String phone,
        @NotBlank @Size(max = 120) String vehicle,
        @NotNull @DecimalMin("0.0") @DecimalMax("5.0") BigDecimal rating,
        @NotNull ProviderStatus status,
        @NotNull @DecimalMin("-90.0") @DecimalMax("90.0") Double currentLat,
        @NotNull @DecimalMin("-180.0") @DecimalMax("180.0") Double currentLng
) {
}
