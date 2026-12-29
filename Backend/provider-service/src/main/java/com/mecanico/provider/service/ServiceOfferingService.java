package com.mecanico.provider.service;

import com.mecanico.provider.dto.ServiceOfferingRequest;
import com.mecanico.provider.entity.Provider;
import com.mecanico.provider.entity.ServiceOffering;
import com.mecanico.provider.exception.ResourceNotFoundException;
import com.mecanico.provider.repository.ProviderRepository;
import com.mecanico.provider.repository.ServiceOfferingRepository;
import com.mecanico.provider.security.ProviderAccess;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
@Transactional
public class ServiceOfferingService {

    private final ServiceOfferingRepository serviceOfferingRepository;
    private final ProviderRepository providerRepository;
    private final ProviderAccess access;

    public ServiceOfferingService(ServiceOfferingRepository serviceOfferingRepository,
                                  ProviderRepository providerRepository, ProviderAccess access) {
        this.serviceOfferingRepository = serviceOfferingRepository;
        this.providerRepository = providerRepository;
        this.access = access;
    }

    @Transactional(readOnly = true)
    public List<ServiceOffering> getServicesByProviderId(Long providerId) {
        if (!providerRepository.existsById(providerId)) {
            throw new ResourceNotFoundException("Prestataire introuvable avec l'ID: " + providerId);
        }
        return serviceOfferingRepository.findByProviderId(providerId);
    }

    public ServiceOffering addServiceToProvider(Long providerId, ServiceOfferingRequest request) {
        Provider provider = providerRepository.findById(providerId)
                .orElseThrow(() -> new ResourceNotFoundException("Prestataire introuvable avec l'ID: " + providerId));

        access.requireManager(provider);
        provider.getType().requireSupported(request.getServiceType());
        ServiceOffering offering = new ServiceOffering(
                request.getServiceType(),
                request.getBasePrice(),
                request.getPricePerKm(),
                request.getEstimatedDuration()
        );
        if (request.getActive() != null) {
            offering.setActive(request.getActive());
        }
        provider.addService(offering);

        // Update provider minimum starting price if needed
        updateProviderStartingPrice(provider);

        return serviceOfferingRepository.save(offering);
    }

    // Business method from class diagram
    public ServiceOffering updateServicePrice(Long serviceId, BigDecimal basePrice, BigDecimal pricePerKm) {
        if ((basePrice != null && basePrice.signum() < 0) || (pricePerKm != null && pricePerKm.signum() < 0)) {
            throw new IllegalArgumentException("Le tarif doit être positif ou nul.");
        }
        ServiceOffering offering = serviceOfferingRepository.findById(serviceId)
                .orElseThrow(() -> new ResourceNotFoundException("Offre de service introuvable avec l'ID: " + serviceId));

        access.requireManager(offering.getProvider());
        offering.getProvider().getType().requireSupported(offering.getServiceType());
        offering.updatePrice(basePrice == null ? offering.getBasePrice() : basePrice,
                pricePerKm == null ? offering.getPricePerKm() : pricePerKm);
        updateProviderStartingPrice(offering.getProvider());
        return serviceOfferingRepository.save(offering);
    }

    public ServiceOffering updateService(Long serviceId, ServiceOfferingRequest request) {
        ServiceOffering offering = serviceOfferingRepository.findById(serviceId)
                .orElseThrow(() -> new ResourceNotFoundException("Offre de service introuvable avec l'ID: " + serviceId));

        access.requireManager(offering.getProvider());
        boolean deactivatingLegacyOffer = Boolean.FALSE.equals(request.getActive())
                && request.getServiceType() == offering.getServiceType();
        if (!deactivatingLegacyOffer) {
            offering.getProvider().getType().requireSupported(request.getServiceType());
        }
        offering.setServiceType(request.getServiceType());
        if (request.getBasePrice() != null) offering.setBasePrice(request.getBasePrice());
        if (request.getPricePerKm() != null) offering.setPricePerKm(request.getPricePerKm());
        if (request.getEstimatedDuration() != null) offering.setEstimatedDuration(request.getEstimatedDuration());
        if (request.getActive() != null) offering.setActive(request.getActive());

        updateProviderStartingPrice(offering.getProvider());
        return serviceOfferingRepository.save(offering);
    }

    public void deleteService(Long serviceId) {
        ServiceOffering offering = serviceOfferingRepository.findById(serviceId)
                .orElseThrow(() -> new ResourceNotFoundException("Offre de service introuvable avec l'ID: " + serviceId));

        Provider provider = offering.getProvider();
        access.requireManager(provider);
        if (provider != null) {
            provider.removeService(offering);
            updateProviderStartingPrice(provider);
        }
        serviceOfferingRepository.delete(offering);
    }

    private void updateProviderStartingPrice(Provider provider) {
        if (provider != null && provider.getServices() != null) {
            BigDecimal min = provider.getServices().stream()
                    .filter(s -> Boolean.TRUE.equals(s.getActive()) && s.getBasePrice() != null
                            && provider.getType().supports(s.getServiceType()))
                    .map(ServiceOffering::getBasePrice)
                    .min(BigDecimal::compareTo)
                    .orElse(null);
            provider.setPrice(min);
            providerRepository.save(provider);
        }
    }
}
