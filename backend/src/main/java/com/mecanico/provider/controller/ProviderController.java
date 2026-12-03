package com.mecanico.provider.controller;

import com.mecanico.provider.dto.OpenStatusResponse;
import com.mecanico.provider.dto.ProviderRequest;
import com.mecanico.provider.dto.RatingUpdateRequest;
import com.mecanico.provider.entity.Provider;
import com.mecanico.provider.enums.ProviderStatus;
import com.mecanico.provider.enums.ProviderType;
import com.mecanico.provider.service.ProviderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/providers")
@CrossOrigin(origins = "*")
@Tag(name = "Provider API", description = "Gestion du catalogue des prestataires automobiles (MS4)")
public class ProviderController {

    private final ProviderService providerService;

    public ProviderController(ProviderService providerService) {
        this.providerService = providerService;
    }

    @GetMapping
    @Operation(summary = "Rechercher et filtrer les prestataires")
    public ResponseEntity<List<Provider>> getAllProviders(
            @RequestParam(required = false) ProviderType type,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) ProviderStatus status,
            @RequestParam(required = false) Boolean available,
            @RequestParam(required = false) String query) {
        return ResponseEntity.ok(providerService.getAllProviders(type, city, status, available, query));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Obtenir les détails complets d'un prestataire")
    public ResponseEntity<Provider> getProviderById(@PathVariable Long id) {
        return ResponseEntity.ok(providerService.getProviderById(id));
    }

    @GetMapping("/nearby")
    @Operation(summary = "Localiser les prestataires à proximité (Rayon en km)")
    public ResponseEntity<List<Provider>> findNearby(
            @RequestParam Double latitude,
            @RequestParam Double longitude,
            @RequestParam(required = false, defaultValue = "25.0") Double radiusKm) {
        return ResponseEntity.ok(providerService.findNearbyProviders(latitude, longitude, radiusKm));
    }

    @GetMapping("/{id}/is-open-now")
    @Operation(summary = "Vérifier si le prestataire est ouvert actuellement")
    public ResponseEntity<OpenStatusResponse> isOpenNow(@PathVariable Long id) {
        return ResponseEntity.ok(providerService.isOpenNow(id));
    }

    @PostMapping
    @Operation(summary = "Créer un nouveau prestataire")
    public ResponseEntity<Provider> createProvider(@Valid @RequestBody ProviderRequest request) {
        return new ResponseEntity<>(providerService.createProvider(request), HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Modifier les informations d'un prestataire")
    public ResponseEntity<Provider> updateProvider(@PathVariable Long id, @Valid @RequestBody ProviderRequest request) {
        return ResponseEntity.ok(providerService.updateProvider(id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Supprimer un prestataire")
    public ResponseEntity<Void> deleteProvider(@PathVariable Long id) {
        providerService.deleteProvider(id);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{id}/deactivate")
    @Operation(summary = "Désactiver un prestataire (méthode métier)")
    public ResponseEntity<Provider> deactivateProvider(@PathVariable Long id) {
        return ResponseEntity.ok(providerService.deactivateProvider(id));
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Modifier le statut d'un prestataire (ACTIVE, INACTIVE, SUSPENDED)")
    public ResponseEntity<Provider> updateStatus(@PathVariable Long id, @RequestParam ProviderStatus status) {
        return ResponseEntity.ok(providerService.updateProviderStatus(id, status));
    }

    @PatchMapping("/{id}/availability")
    @Operation(summary = "Activer ou désactiver la disponibilité immédiate")
    public ResponseEntity<Provider> toggleAvailability(@PathVariable Long id, @RequestParam Boolean available) {
        return ResponseEntity.ok(providerService.toggleAvailability(id, available));
    }

    @PostMapping("/{id}/rating")
    @Operation(summary = "Mettre à jour la note moyenne du prestataire (updateRating)")
    public ResponseEntity<Provider> updateRating(@PathVariable Long id, @Valid @RequestBody RatingUpdateRequest request) {
        return ResponseEntity.ok(providerService.updateRating(id, request.getRating()));
    }
}
