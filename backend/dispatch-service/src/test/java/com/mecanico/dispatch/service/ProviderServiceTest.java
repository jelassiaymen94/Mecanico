package com.mecanico.dispatch.service;

import com.mecanico.dispatch.dto.NearbyProviderResponse;
import com.mecanico.dispatch.dto.ProviderRequest;
import com.mecanico.dispatch.dto.ProviderResponse;
import com.mecanico.dispatch.dto.RoutePoint;
import com.mecanico.dispatch.dto.RoutePreviewResponse;
import com.mecanico.dispatch.dto.RouteResult;
import com.mecanico.dispatch.entity.Provider;
import com.mecanico.dispatch.entity.ProviderStatus;
import com.mecanico.dispatch.exception.ResourceNotFoundException;
import com.mecanico.dispatch.repository.ProviderRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProviderServiceTest {

    @Mock
    private ProviderRepository providerRepository;

    @Mock
    private RoutingService routingService;

    private ProviderService providerService;

    @BeforeEach
    void setUp() {
        providerService = new ProviderService(providerRepository, 30.0, routingService);
    }

    @Test
    void nearbyShouldSortAvailableProvidersByDistanceAndComputeEta() {
        Provider near = provider(1L, "Near provider", 36.8065, 10.1815);
        Provider far = provider(2L, "Far provider", 36.8782, 10.3247);

        when(providerRepository.findByStatus(ProviderStatus.AVAILABLE)).thenReturn(List.of(far, near));

        List<NearbyProviderResponse> result = providerService.nearby(36.8065, 10.1815, 50.0, 10);

        assertThat(result).hasSize(2);
        assertThat(result.get(0).id()).isEqualTo(1L);
        assertThat(result.get(0).distanceKm()).isEqualByComparingTo("0.00");
        assertThat(result.get(0).etaMinutes()).isEqualTo(1);
        assertThat(result.get(1).distanceKm().doubleValue()).isGreaterThan(0);
        assertThat(result.get(1).etaMinutes()).isGreaterThanOrEqualTo(1);
    }

    @Test
    void createShouldPersistProviderAndReturnResponse() {
        ProviderRequest request = new ProviderRequest(
                "New provider",
                "+216 70 000 999",
                "Tow truck",
                new BigDecimal("4.5"),
                ProviderStatus.AVAILABLE,
                36.8065,
                10.1815
        );
        when(providerRepository.save(any(Provider.class))).thenAnswer(invocation -> {
            Provider provider = invocation.getArgument(0);
            ReflectionTestUtils.setField(provider, "id", 5L);
            return provider;
        });

        ProviderResponse response = providerService.create(request);

        assertThat(response.id()).isEqualTo(5L);
        assertThat(response.name()).isEqualTo("New provider");
        assertThat(response.status()).isEqualTo(ProviderStatus.AVAILABLE);
    }

    @Test
    void getShouldThrowWhenProviderDoesNotExist() {
        when(providerRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> providerService.get(99L))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("99");
    }

    @Test
    void routePreviewShouldDelegateToRoutingService() {
        Provider provider = provider(1L, "Karim Assistance", 36.8105, 10.1875);
        RouteResult route = new RouteResult(
                List.of(new RoutePoint(36.8105, 10.1875), new RoutePoint(36.8065, 10.1815)),
                new BigDecimal("0.94"),
                2,
                "OSRM"
        );
        when(providerRepository.findById(1L)).thenReturn(Optional.of(provider));
        when(routingService.route(36.8105, 10.1875, 36.8065, 10.1815)).thenReturn(route);

        RoutePreviewResponse response = providerService.routePreview(1L, 36.8065, 10.1815);

        assertThat(response.providerId()).isEqualTo(1L);
        assertThat(response.source()).isEqualTo("OSRM");
        assertThat(response.distanceKm()).isEqualByComparingTo("0.94");
        assertThat(response.etaMinutes()).isEqualTo(2);
        assertThat(response.points()).hasSize(2);
    }

    private Provider provider(Long id, String name, double latitude, double longitude) {
        Provider provider = new Provider(
                name,
                "+216 70 000 000",
                "Tow truck",
                new BigDecimal("4.7"),
                ProviderStatus.AVAILABLE,
                latitude,
                longitude
        );
        ReflectionTestUtils.setField(provider, "id", id);
        return provider;
    }
}
