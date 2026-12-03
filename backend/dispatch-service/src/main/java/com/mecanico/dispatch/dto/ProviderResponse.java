package com.mecanico.dispatch.dto;

import com.mecanico.dispatch.entity.Provider;
import com.mecanico.dispatch.entity.ProviderStatus;

import java.math.BigDecimal;
import java.time.Instant;

public record ProviderResponse(
        Long id,
        String name,
        String phone,
        String vehicle,
        BigDecimal rating,
        ProviderStatus status,
        double currentLat,
        double currentLng,
        Instant createdAt,
        Instant updatedAt
) {
    public static ProviderResponse from(Provider provider) {
        return new ProviderResponse(
                provider.getId(),
                provider.getName(),
                provider.getPhone(),
                provider.getVehicle(),
                provider.getRating(),
                provider.getStatus(),
                provider.getCurrentLat(),
                provider.getCurrentLng(),
                provider.getCreatedAt(),
                provider.getUpdatedAt()
        );
    }
}
