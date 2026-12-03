package com.mecanico.provider.controller;

import com.mecanico.provider.dto.ServiceOfferingRequest;
import com.mecanico.provider.entity.ServiceOffering;
import com.mecanico.provider.service.ServiceOfferingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@CrossOrigin(origins = "*")
@Tag(name = "Service Offering API", description = "Gestion des offres de services et tarifs des prestataires")
public class ServiceOfferingController {

    private final ServiceOfferingService serviceOfferingService;

    public ServiceOfferingController(ServiceOfferingService serviceOfferingService) {
        this.serviceOfferingService = serviceOfferingService;
    }

    @GetMapping("/api/providers/{providerId}/services")
    @Operation(summary = "Lister les offres de services d'un prestataire")
    public ResponseEntity<List<ServiceOffering>> getServicesByProviderId(@PathVariable Long providerId) {
        return ResponseEntity.ok(serviceOfferingService.getServicesByProviderId(providerId));
    }

    @PostMapping("/api/providers/{providerId}/services")
    @Operation(summary = "Ajouter une nouvelle prestation à un prestataire")
    public ResponseEntity<ServiceOffering> addService(
            @PathVariable Long providerId,
            @Valid @RequestBody ServiceOfferingRequest request) {
        return new ResponseEntity<>(serviceOfferingService.addServiceToProvider(providerId, request), HttpStatus.CREATED);
    }

    @PutMapping("/api/services/{id}")
    @Operation(summary = "Modifier une prestation")
    public ResponseEntity<ServiceOffering> updateService(
            @PathVariable Long id,
            @Valid @RequestBody ServiceOfferingRequest request) {
        return ResponseEntity.ok(serviceOfferingService.updateService(id, request));
    }

    @PatchMapping("/api/services/{id}/price")
    @Operation(summary = "Mettre à jour le tarif de base et par km (updatePrice)")
    public ResponseEntity<ServiceOffering> updatePrice(
            @PathVariable Long id,
            @RequestParam(required = false) BigDecimal basePrice,
            @RequestParam(required = false) BigDecimal pricePerKm) {
        return ResponseEntity.ok(serviceOfferingService.updateServicePrice(id, basePrice, pricePerKm));
    }

    @DeleteMapping("/api/services/{id}")
    @Operation(summary = "Supprimer une prestation")
    public ResponseEntity<Void> deleteService(@PathVariable Long id) {
        serviceOfferingService.deleteService(id);
        return ResponseEntity.noContent().build();
    }
}
