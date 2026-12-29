package com.mecanico.provider.service;

import com.mecanico.provider.dto.AvailabilitySlotRequest;
import com.mecanico.provider.entity.AvailabilitySlot;
import com.mecanico.provider.entity.Provider;
import com.mecanico.provider.exception.ResourceNotFoundException;
import com.mecanico.provider.repository.AvailabilitySlotRepository;
import com.mecanico.provider.repository.ProviderRepository;
import com.mecanico.provider.security.ProviderAccess;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Service
@Transactional
public class AvailabilitySlotService {

    private final AvailabilitySlotRepository availabilitySlotRepository;
    private final ProviderRepository providerRepository;
    private final ProviderAccess access;

    public AvailabilitySlotService(AvailabilitySlotRepository availabilitySlotRepository,
                                   ProviderRepository providerRepository, ProviderAccess access) {
        this.availabilitySlotRepository = availabilitySlotRepository;
        this.providerRepository = providerRepository;
        this.access = access;
    }

    @Transactional(readOnly = true)
    public List<AvailabilitySlot> getSlotsByProviderId(Long providerId) {
        if (!providerRepository.existsById(providerId)) {
            throw new ResourceNotFoundException("Prestataire introuvable avec l'ID: " + providerId);
        }
        return availabilitySlotRepository.findByProviderIdOrderByDayOfWeekAsc(providerId);
    }

    public AvailabilitySlot addSlot(Long providerId, AvailabilitySlotRequest request) {
        Provider provider = providerRepository.findById(providerId)
                .orElseThrow(() -> new ResourceNotFoundException("Prestataire introuvable avec l'ID: " + providerId));

        access.requireManager(provider);
        AvailabilitySlot slot = new AvailabilitySlot(
                request.getDayOfWeek(),
                request.getOpenTime(),
                request.getCloseTime(),
                request.getAvailable24h()
        );
        provider.addAvailabilitySlot(slot);
        WeeklySchedule.validate(slot.getProvider().getAvailabilitySlots());
        return availabilitySlotRepository.save(slot);
    }

    public List<AvailabilitySlot> setWeeklySlots(Long providerId, List<AvailabilitySlotRequest> requests) {
        Provider provider = providerRepository.findById(providerId)
                .orElseThrow(() -> new ResourceNotFoundException("Prestataire introuvable avec l'ID: " + providerId));

        access.requireManager(provider);
        // Clear existing slots
        provider.getAvailabilitySlots().clear();
        availabilitySlotRepository.deleteByProviderId(providerId);

        List<AvailabilitySlot> newSlots = new ArrayList<>();
        if (requests != null) {
            for (var req : requests) {
                AvailabilitySlot slot = new AvailabilitySlot(
                        req.getDayOfWeek(),
                        req.getOpenTime(),
                        req.getCloseTime(),
                        req.getAvailable24h()
                );
                provider.addAvailabilitySlot(slot);
                newSlots.add(slot);
            }
        }
        WeeklySchedule.validate(newSlots);
        return availabilitySlotRepository.saveAll(newSlots);
    }

    public AvailabilitySlot updateSlot(Long slotId, AvailabilitySlotRequest request) {
        AvailabilitySlot slot = availabilitySlotRepository.findById(slotId)
                .orElseThrow(() -> new ResourceNotFoundException("Créneau horaire introuvable avec l'ID: " + slotId));

        access.requireManager(slot.getProvider());
        if (request.getDayOfWeek() != null) slot.setDayOfWeek(request.getDayOfWeek());
        if (request.getOpenTime() != null) slot.setOpenTime(request.getOpenTime());
        if (request.getCloseTime() != null) slot.setCloseTime(request.getCloseTime());
        if (request.getAvailable24h() != null) slot.setAvailable24h(request.getAvailable24h());

        WeeklySchedule.validate(slot.getProvider().getAvailabilitySlots());
        return availabilitySlotRepository.save(slot);
    }

    public void deleteSlot(Long slotId) {
        AvailabilitySlot slot = availabilitySlotRepository.findById(slotId)
                .orElseThrow(() -> new ResourceNotFoundException("Créneau horaire introuvable avec l'ID: " + slotId));

        Provider provider = slot.getProvider();
        access.requireManager(provider);
        if (provider != null) {
            provider.removeAvailabilitySlot(slot);
        }
        availabilitySlotRepository.delete(slot);
    }
}
