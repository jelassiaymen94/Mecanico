package com.mecanico.dispatch.service;

import com.mecanico.dispatch.dto.NearbyProviderResponse;
import com.mecanico.dispatch.dto.PageResponse;
import com.mecanico.dispatch.dto.ProviderRequest;
import com.mecanico.dispatch.dto.ProviderResponse;
import com.mecanico.dispatch.dto.RoutePreviewResponse;
import com.mecanico.dispatch.dto.RouteResult;
import com.mecanico.dispatch.entity.Provider;
import com.mecanico.dispatch.entity.ProviderStatus;
import com.mecanico.dispatch.exception.ResourceNotFoundException;
import com.mecanico.dispatch.repository.ProviderRepository;
import com.mecanico.dispatch.util.GeoUtils;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;

@Service
@Transactional
public class ProviderService {

    private final ProviderRepository providerRepository;
    private final RoutingService routingService;
    private final double averageSpeedKmh;

    public ProviderService(
            ProviderRepository providerRepository,
            @Value("${app.dispatch.average-speed-kmh:30}") double averageSpeedKmh,
            RoutingService routingService
    ) {
        this.providerRepository = providerRepository;
        this.averageSpeedKmh = averageSpeedKmh;
        this.routingService = routingService;
    }

    public ProviderResponse create(ProviderRequest request) {
        Provider provider = new Provider(
                request.name().trim(),
                request.phone().trim(),
                request.vehicle().trim(),
                request.rating(),
                request.status(),
                request.currentLat(),
                request.currentLng()
        );
        return ProviderResponse.from(providerRepository.save(provider));
    }

    @Transactional(readOnly = true)
    public ProviderResponse get(Long id) {
        return ProviderResponse.from(findById(id));
    }

    @Transactional(readOnly = true)
    public PageResponse<ProviderResponse> list(ProviderStatus status, Pageable pageable) {
        Specification<Provider> specification = (root, query, criteriaBuilder) -> criteriaBuilder.conjunction();

        if (status != null) {
            specification = specification.and((root, query, criteriaBuilder) ->
                    criteriaBuilder.equal(root.get("status"), status));
        }

        Page<Provider> page = providerRepository.findAll(specification, pageable);
        return PageResponse.from(page.map(ProviderResponse::from));
    }

    public ProviderResponse update(Long id, ProviderRequest request) {
        Provider provider = findById(id);
        provider.setName(request.name().trim());
        provider.setPhone(request.phone().trim());
        provider.setVehicle(request.vehicle().trim());
        provider.setRating(request.rating());
        provider.setStatus(request.status());
        provider.setCurrentLat(request.currentLat());
        provider.setCurrentLng(request.currentLng());
        return ProviderResponse.from(providerRepository.save(provider));
    }

    public void delete(Long id) {
        providerRepository.delete(findById(id));
    }

    @Transactional(readOnly = true)
    public List<NearbyProviderResponse> nearby(double latitude, double longitude, double radiusKm, int limit) {
        return providerRepository.findByStatus(ProviderStatus.AVAILABLE).stream()
                .map(provider -> {
                    double distanceKm = GeoUtils.distanceKm(
                            latitude,
                            longitude,
                            provider.getCurrentLat(),
                            provider.getCurrentLng()
                    );
                    return NearbyProviderResponse.from(
                            provider,
                            GeoUtils.roundedDistanceKm(distanceKm),
                            GeoUtils.etaMinutes(distanceKm, averageSpeedKmh)
                    );
                })
                .filter(provider -> provider.distanceKm().doubleValue() <= radiusKm)
                .sorted(Comparator.comparing(NearbyProviderResponse::distanceKm)
                        .thenComparing(NearbyProviderResponse::name))
                .limit(limit)
                .toList();
    }

    @Transactional(readOnly = true)
    public RoutePreviewResponse routePreview(Long providerId, double targetLat, double targetLng) {
        Provider provider = findById(providerId);
        RouteResult route = routingService.route(
                provider.getCurrentLat(),
                provider.getCurrentLng(),
                targetLat,
                targetLng
        );
        return RoutePreviewResponse.from(providerId, route);
    }

    private Provider findById(Long id) {
        return providerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Provider " + id + " not found"));
    }
}
