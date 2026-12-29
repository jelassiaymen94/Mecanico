package com.mecanico.dispatch.dto;

import com.mecanico.dispatch.entity.Provider;
import com.mecanico.dispatch.entity.ProviderStatus;

import java.math.BigDecimal;

public record ProviderSummary(
        Long id,
        String name,
        String phone,
        String vehicle,
        BigDecimal rating,
        ProviderStatus status
) {
    public static ProviderSummary from(Provider provider) {
        return new ProviderSummary(
                provider.getId(),
                provider.getName(),
                provider.getPhone(),
                provider.getVehicle(),
                provider.getRating(),
                provider.getStatus()
        );
    }
}
