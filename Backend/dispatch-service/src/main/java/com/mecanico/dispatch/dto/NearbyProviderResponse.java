package com.mecanico.dispatch.dto;

import com.mecanico.dispatch.entity.Provider;
import com.mecanico.dispatch.entity.ProviderStatus;

import java.math.BigDecimal;

public record NearbyProviderResponse(
        Long id,
        String name,
        String phone,
        String vehicle,
        BigDecimal rating,
        ProviderStatus status,
        double currentLat,
        double currentLng,
        BigDecimal distanceKm,
        int etaMinutes
) {
    public static NearbyProviderResponse from(Provider provider, BigDecimal distanceKm, int etaMinutes) {
        return new NearbyProviderResponse(
                provider.getId(),
                provider.getName(),
                provider.getPhone(),
                provider.getVehicle(),
                provider.getRating(),
                provider.getStatus(),
                provider.getCurrentLat(),
                provider.getCurrentLng(),
                distanceKm,
                etaMinutes
        );
    }
}
