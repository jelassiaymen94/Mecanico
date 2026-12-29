package com.mecanico.provider.service;

import com.mecanico.provider.dto.ServiceOfferingRequest;
import com.mecanico.provider.entity.AvailabilitySlot;
import com.mecanico.provider.entity.Provider;
import com.mecanico.provider.entity.ServiceOffering;
import com.mecanico.provider.enums.ProviderType;
import com.mecanico.provider.enums.ServiceType;
import com.mecanico.provider.repository.ProviderRepository;
import com.mecanico.provider.repository.ServiceOfferingRepository;
import com.mecanico.provider.security.ProviderAccess;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class ProviderOfferCompatibilityTest {
    private final ProviderRepository providers = mock(ProviderRepository.class);
    private final ServiceOfferingRepository offers = mock(ServiceOfferingRepository.class);

    @Test
    void excludesAnIncompatibleLegacyOfferFromQuotes() {
        var towing = provider(1L, ProviderType.TOWING);
        var mechanic = provider(2L, ProviderType.MECHANIC);
        for (var provider : List.of(towing, mechanic)) {
            provider.addService(new ServiceOffering(ServiceType.OIL_CHANGE, BigDecimal.TEN, BigDecimal.ZERO, 30));
        }
        when(providers.findNearbyProviders(35.8, 10.6, 60.0)).thenReturn(List.of(towing, mechanic));
        var routing = mock(OpenRouteServiceClient.class);
        when(routing.approachTrips(anyList(), anyDouble(), anyDouble())).thenReturn(Map.of());

        var quotes = new ProviderService(providers, routing, mock(ProviderAccess.class))
                .quotes(ServiceType.OIL_CHANGE, LocalDateTime.parse("2027-01-05T12:00"), 35.8, 10.6, 60);
        assertEquals(List.of(2L), quotes.stream().map(ProviderService.Quote::providerId).toList());
        assertEquals(ServiceType.OIL_CHANGE, quotes.get(0).serviceType());
    }

    @Test
    void refusesToAddOilChangeToATowingProvider() {
        when(providers.findById(1L)).thenReturn(Optional.of(provider(1L, ProviderType.TOWING)));
        var request = new ServiceOfferingRequest();
        request.setServiceType(ServiceType.OIL_CHANGE);
        request.setBasePrice(BigDecimal.TEN);

        var service = new ServiceOfferingService(offers, providers, mock(ProviderAccess.class));
        assertThrows(IllegalArgumentException.class, () -> service.addServiceToProvider(1L, request));
        verifyNoInteractions(offers);
    }

    private static Provider provider(Long id, ProviderType type) {
        var provider = new Provider();
        provider.setId(id);
        provider.setType(type);
        provider.setLatitude(35.8);
        provider.setLongitude(10.6);
        provider.addAvailabilitySlot(new AvailabilitySlot(2, null, null, true));
        return provider;
    }
}
