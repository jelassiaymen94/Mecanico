package com.mecanico.provider.service;

import com.mecanico.provider.dto.OpenStatusResponse;
import com.mecanico.provider.dto.ProviderRequest;
import com.mecanico.provider.entity.AvailabilitySlot;
import com.mecanico.provider.entity.Provider;
import com.mecanico.provider.entity.ServiceOffering;
import com.mecanico.provider.enums.ProviderStatus;
import com.mecanico.provider.enums.ProviderType;
import com.mecanico.provider.exception.ResourceNotFoundException;
import com.mecanico.provider.repository.AvailabilitySlotRepository;
import com.mecanico.provider.repository.ProviderRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

@Service
@Transactional
public class ProviderService {

    private final ProviderRepository providerRepository;
    private final AvailabilitySlotRepository availabilitySlotRepository;

    public ProviderService(ProviderRepository providerRepository,
                           AvailabilitySlotRepository availabilitySlotRepository) {
        this.providerRepository = providerRepository;
        this.availabilitySlotRepository = availabilitySlotRepository;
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
        mapRequestToProvider(request, provider);

        if (request.getServices() != null) {
            for (var sReq : request.getServices()) {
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

        // Auto-calculate starting price if not set
        calculateStartingPrice(provider);

        return providerRepository.save(provider);
    }

    public Provider updateProvider(Long id, ProviderRequest request) {
        Provider provider = getProviderById(id);
        mapRequestToProvider(request, provider);
        calculateStartingPrice(provider);
        return providerRepository.save(provider);
    }

    public void deleteProvider(Long id) {
        if (!providerRepository.existsById(id)) {
            throw new ResourceNotFoundException("Prestataire introuvable avec l'ID: " + id);
        }
        providerRepository.deleteById(id);
    }

    // Business method from class diagram
    public Provider deactivateProvider(Long id) {
        Provider provider = getProviderById(id);
        provider.deactivate();
        return providerRepository.save(provider);
    }

    public Provider updateProviderStatus(Long id, ProviderStatus status) {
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
        provider.setAvailable(available);
        return providerRepository.save(provider);
    }

    // Business method from class diagram
    public Provider updateRating(Long id, double rating) {
        Provider provider = getProviderById(id);
        provider.updateRating(rating);
        return providerRepository.save(provider);
    }

    @Transactional(readOnly = true)
    public OpenStatusResponse isOpenNow(Long id) {
        Provider provider = getProviderById(id);

        if (!Boolean.TRUE.equals(provider.getAvailable()) || provider.getStatus() != ProviderStatus.ACTIVE) {
            return new OpenStatusResponse(id, false, false, null, LocalTime.now(), "Prestataire actuellement indisponible ou inactif");
        }

        DayOfWeek today = LocalDate.now().getDayOfWeek();
        int dayOfWeekInt = today.getValue(); // 1 = Monday ... 7 = Sunday
        LocalTime now = LocalTime.now();

        Optional<AvailabilitySlot> slotOpt = availabilitySlotRepository.findByProviderIdAndDayOfWeek(id, dayOfWeekInt);

        if (slotOpt.isEmpty()) {
            return new OpenStatusResponse(id, false, false, dayOfWeekInt, now, "Fermé (aucun créneau horaire aujourd'hui)");
        }

        AvailabilitySlot slot = slotOpt.get();
        if (Boolean.TRUE.equals(slot.getAvailable24h())) {
            return new OpenStatusResponse(id, true, true, dayOfWeekInt, now, "Ouvert 24h/24");
        }

        if (slot.getOpenTime() != null && slot.getCloseTime() != null) {
            boolean isOpen;
            if (slot.getCloseTime().isAfter(slot.getOpenTime())) {
                isOpen = !now.isBefore(slot.getOpenTime()) && !now.isAfter(slot.getCloseTime());
            } else {
                // overnight slot (e.g. 20:00 to 04:00)
                isOpen = !now.isBefore(slot.getOpenTime()) || !now.isAfter(slot.getCloseTime());
            }
            String msg = isOpen ? "Ouvert actuellement (fermeture à " + slot.getCloseTime() + ")" : "Fermé actuellement";
            return new OpenStatusResponse(id, isOpen, false, dayOfWeekInt, now, msg);
        }

        return new OpenStatusResponse(id, true, false, dayOfWeekInt, now, "Horaires flexibles");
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
