package com.mecanico.provider.service;

import com.mecanico.provider.dto.OpenStatusResponse;
import com.mecanico.provider.dto.ProviderRequest;
import com.mecanico.provider.entity.AvailabilitySlot;
import com.mecanico.provider.entity.Provider;
import com.mecanico.provider.entity.ServiceOffering;
import com.mecanico.provider.enums.ProviderStatus;
import com.mecanico.provider.enums.ProviderType;
import com.mecanico.provider.enums.ServiceType;
import com.mecanico.provider.exception.ResourceNotFoundException;
import com.mecanico.provider.repository.ProviderRepository;
import com.mecanico.provider.security.ProviderAccess;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

@Service
@Transactional
public class ProviderService {

    private final ProviderRepository providerRepository;
    private final OpenRouteServiceClient routing;
    private final ProviderAccess access;

    public ProviderService(ProviderRepository providerRepository,
                           OpenRouteServiceClient routing, ProviderAccess access) {
        this.providerRepository = providerRepository;
        this.routing = routing;
        this.access = access;
    }

    @Transactional(readOnly = true)
    public List<Provider> getAllProviders(ProviderType type, String city, ProviderStatus status, Boolean available, String query) {
        if (type == null && (city == null || city.isBlank()) && status == null && available == null && (query == null || query.isBlank())) {
            return providerRepository.findAll();
        }
        return providerRepository.searchProviders(
                type,
                (city != null && !city.isBlank()) ? city : null,
                status,
                available,
                (query != null && !query.isBlank()) ? query : null
        );
    }

    @Transactional(readOnly = true)
    public Provider getProviderById(Long id) {
        return providerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Prestataire introuvable avec l'ID: " + id));
    }

    @Transactional(readOnly = true)
    public List<Provider> findNearbyProviders(Double lat, Double lng, Double radiusKm) {
        if (radiusKm == null || radiusKm <= 0) {
            radiusKm = 25.0; // 25 km default search radius
        }
        return providerRepository.findNearbyProviders(lat, lng, radiusKm);
    }

    public Provider createProvider(ProviderRequest request) {
        Provider provider = new Provider();
        String owner = access.ownerForNewProvider(request.getUserId());
        mapRequestToProvider(request, provider);
        provider.setUserId(owner);

        if (request.getServices() != null) {
            for (var sReq : request.getServices()) {
                provider.getType().requireSupported(sReq.getServiceType());
                ServiceOffering so = new ServiceOffering(
                        sReq.getServiceType(),
                        sReq.getBasePrice(),
                        sReq.getPricePerKm(),
                        sReq.getEstimatedDuration()
                );
                if (sReq.getActive() != null) so.setActive(sReq.getActive());
                provider.addService(so);
            }
        }

        if (request.getAvailabilitySlots() != null) {
            for (var aReq : request.getAvailabilitySlots()) {
                AvailabilitySlot slot = new AvailabilitySlot(
                        aReq.getDayOfWeek(),
                        aReq.getOpenTime(),
                        aReq.getCloseTime(),
                        aReq.getAvailable24h()
                );
                provider.addAvailabilitySlot(slot);
            }
        }

        WeeklySchedule.validate(provider.getAvailabilitySlots());
        // Auto-calculate starting price if not set
        calculateStartingPrice(provider);

        return providerRepository.save(provider);
    }

    public Provider updateProvider(Long id, ProviderRequest request) {
        Provider provider = getProviderById(id);
        access.requireManager(provider);
        if (!access.isAdmin() && ((request.getUserId() != null && !request.getUserId().equals(provider.getUserId()))
                || (request.getStatus() != null && request.getStatus() != provider.getStatus()))) {
            throw new AccessDeniedException("Seul un administrateur peut modifier le propriétaire ou le statut.");
        }
        if (request.getType() != null && request.getType() != provider.getType()) {
            provider.getServices().stream().filter(offer -> Boolean.TRUE.equals(offer.getActive()))
                    .forEach(offer -> request.getType().requireSupported(offer.getServiceType()));
        }
        mapRequestToProvider(request, provider);
        calculateStartingPrice(provider);
        return providerRepository.save(provider);
    }

    public void deleteProvider(Long id) {
        access.requireAdmin();
        if (!providerRepository.existsById(id)) {
            throw new ResourceNotFoundException("Prestataire introuvable avec l'ID: " + id);
        }
        providerRepository.deleteById(id);
    }

    // Business method from class diagram
    public Provider deactivateProvider(Long id) {
        access.requireAdmin();
        Provider provider = getProviderById(id);
        provider.deactivate();
        return providerRepository.save(provider);
    }

    public Provider updateProviderStatus(Long id, ProviderStatus status) {
        access.requireAdmin();
        Provider provider = getProviderById(id);
        provider.setStatus(status);
        if (status == ProviderStatus.ACTIVE) {
            provider.setAvailable(true);
        } else {
            provider.setAvailable(false);
        }
        return providerRepository.save(provider);
    }

    public Provider toggleAvailability(Long id, Boolean available) {
        Provider provider = getProviderById(id);
        access.requireManager(provider);
        if (Boolean.TRUE.equals(available) && provider.getStatus() != ProviderStatus.ACTIVE) {
            throw new IllegalArgumentException("Seul un prestataire actif peut se déclarer disponible.");
        }
        provider.setAvailable(available);
        return providerRepository.save(provider);
    }

    // Business method from class diagram
    public Provider updateRating(Long id, double rating) {
        access.requireAdmin();
        Provider provider = getProviderById(id);
        provider.updateRating(rating);
        return providerRepository.save(provider);
    }

    @Transactional(readOnly = true)
    public OpenStatusResponse isOpenNow(Long id) {
        Provider provider = getProviderById(id);

        var now = java.time.LocalDateTime.now(java.time.ZoneId.of("Africa/Tunis"));
        var slot = openSlot(provider, now);
        return new OpenStatusResponse(id, slot.isPresent(), slot.map(AvailabilitySlot::getAvailable24h).orElse(false),
                now.getDayOfWeek().getValue(), now.toLocalTime(), slot.isPresent() ? "Ouvert actuellement" : "Fermé actuellement");
    }

    static Optional<AvailabilitySlot> openSlot(Provider provider, java.time.LocalDateTime at) {
        if (provider.getStatus() != ProviderStatus.ACTIVE || !Boolean.TRUE.equals(provider.getAvailable())
                || provider.getClosedDates().contains(at.toLocalDate())) return Optional.empty();
        return provider.getAvailabilitySlots().stream().filter(slot -> {
            boolean today = slot.getDayOfWeek() == at.getDayOfWeek().getValue();
            if (Boolean.TRUE.equals(slot.getAvailable24h())) return today;
            var start = slot.getOpenTime();
            var end = slot.getCloseTime();
            if (start == null || end == null) return today && start == null && end == null;
            var time = at.toLocalTime();
            if (!end.isBefore(start)) return today && !time.isBefore(start) && time.isBefore(end);
            var yesterday = at.toLocalDate().minusDays(1);
            return (today && !time.isBefore(start)) || (slot.getDayOfWeek() == yesterday.getDayOfWeek().getValue()
                    && !provider.getClosedDates().contains(yesterday) && time.isBefore(end));
        }).findFirst();
    }

    public void setClosure(Long id, java.time.LocalDate date, boolean closed) {
        var provider = getProviderById(id);
        access.requireManager(provider);
        var dates = provider.getClosedDates();
        if (closed) dates.add(date); else dates.remove(date);
    }

    public enum DistanceType { ROAD, STRAIGHT_LINE }

    public record Quote(Long offerId, Long providerId, String name, ServiceType serviceType, double distanceKm,
                        DistanceType distanceType, Integer travelTimeMinutes, BigDecimal basePrice,
                        BigDecimal pricePerKm, BigDecimal total) {}

    private record QuoteCandidate(Provider provider, List<ServiceOffering> offers) {}

    @Transactional(readOnly = true)
    public List<Quote> quotes(ServiceType service, LocalDateTime at, double lat, double lng, double radiusKm) {
        if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && radiusKm > 0 && radiusKm <= 500))
            throw new IllegalArgumentException("Coordonnées invalides ou rayon hors de 0 à 500 km.");

        List<QuoteCandidate> candidates = new ArrayList<>();
        for (var provider : providerRepository.findNearbyProviders(lat, lng, radiusKm)) {
            if (!provider.getType().supports(service) || openSlot(provider, at).isEmpty()) continue;
            var offers = provider.getServices().stream()
                    .filter(offer -> offer.getServiceType() == service && offer.getBasePrice() != null
                            && Boolean.TRUE.equals(offer.getActive()))
                    .toList();
            if (!offers.isEmpty()) candidates.add(new QuoteCandidate(provider, offers));
        }

        var origins = candidates.stream().map(QuoteCandidate::provider)
                .map(provider -> new OpenRouteServiceClient.Origin(provider.getId(), provider.getLatitude(), provider.getLongitude()))
                .toList();
        var routes = routing.approachTrips(origins, lat, lng);
        List<Quote> results = new ArrayList<>();
        for (var candidate : candidates) {
            var provider = candidate.provider();
            var route = routes.get(provider.getId());
            double rawKm = route == null ? straightLineKm(provider, lat, lng) : route.distanceKm();
            var km = BigDecimal.valueOf(rawKm).setScale(2, RoundingMode.HALF_UP);
            var distanceType = route == null ? DistanceType.STRAIGHT_LINE : DistanceType.ROAD;
            Integer minutes = route == null ? null : route.travelTimeMinutes();
            for (var offer : candidate.offers()) {
                var rate = offer.getPricePerKm() == null ? BigDecimal.ZERO : offer.getPricePerKm();
                var total = offer.getBasePrice().add(rate.multiply(km)).setScale(2, RoundingMode.HALF_UP);
                results.add(new Quote(offer.getId(), provider.getId(), provider.getName(), offer.getServiceType(), km.doubleValue(),
                        distanceType, minutes, offer.getBasePrice(), rate, total));
            }
        }
        results.sort(Comparator.comparing(Quote::total).thenComparingDouble(Quote::distanceKm));
        return results;
    }

    private static double straightLineKm(Provider provider, double lat, double lng) {
        double cosine = Math.sin(Math.toRadians(lat)) * Math.sin(Math.toRadians(provider.getLatitude()))
                + Math.cos(Math.toRadians(lat)) * Math.cos(Math.toRadians(provider.getLatitude()))
                * Math.cos(Math.toRadians(lng - provider.getLongitude()));
        return 6371 * Math.acos(Math.max(-1, Math.min(1, cosine)));
    }

    private void mapRequestToProvider(ProviderRequest request, Provider provider) {
        if (request.getUserId() != null) provider.setUserId(request.getUserId());
        if (request.getName() != null) provider.setName(request.getName());
        if (request.getType() != null) provider.setType(request.getType());
        if (request.getDescription() != null) provider.setDescription(request.getDescription());
        if (request.getPhone() != null) provider.setPhone(request.getPhone());
        if (request.getEmail() != null) provider.setEmail(request.getEmail());
        if (request.getAddress() != null) provider.setAddress(request.getAddress());
        if (request.getLatitude() != null) provider.setLatitude(request.getLatitude());
        if (request.getLongitude() != null) provider.setLongitude(request.getLongitude());
        if (request.getCity() != null) provider.setCity(request.getCity());
        if (request.getStatus() != null) provider.setStatus(request.getStatus());
        if (request.getAvailable() != null) provider.setAvailable(request.getAvailable());
        if (request.getPrice() != null) provider.setPrice(request.getPrice());
    }

    private void calculateStartingPrice(Provider provider) {
        if (provider.getPrice() == null && provider.getServices() != null && !provider.getServices().isEmpty()) {
            BigDecimal minPrice = provider.getServices().stream()
                    .filter(s -> Boolean.TRUE.equals(s.getActive()) && s.getBasePrice() != null)
                    .map(ServiceOffering::getBasePrice)
                    .min(BigDecimal::compareTo)
                    .orElse(null);
            provider.setPrice(minPrice);
        }
    }
}
