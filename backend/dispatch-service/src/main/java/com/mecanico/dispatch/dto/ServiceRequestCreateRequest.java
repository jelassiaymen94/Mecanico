package com.mecanico.dispatch.dto;

import com.mecanico.dispatch.entity.ServiceType;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ServiceRequestCreateRequest(
        @NotBlank @Size(max = 64) String customerId,
        @Email @Size(max = 180) String contactEmail,
        @NotNull ServiceType serviceType,
        @NotBlank @Size(max = 120) String pickupLabel,
        @NotBlank @Size(max = 255) String pickupAddress,
        @NotNull @DecimalMin("-90.0") @DecimalMax("90.0") Double pickupLat,
        @NotNull @DecimalMin("-180.0") @DecimalMax("180.0") Double pickupLng,
        @Size(max = 255) String destination,
        @Size(max = 120) String vehicle,
        @NotBlank @Size(min = 10, max = 500) String description
) {
}
