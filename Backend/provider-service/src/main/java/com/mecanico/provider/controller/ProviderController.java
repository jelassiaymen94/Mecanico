package com.mecanico.provider.controller;

import com.mecanico.provider.dto.OpenStatusResponse;
import com.mecanico.provider.dto.ProviderRequest;
import com.mecanico.provider.dto.RatingUpdateRequest;
import com.mecanico.provider.entity.Provider;
import com.mecanico.provider.enums.ProviderStatus;
import com.mecanico.provider.enums.ProviderType;
import com.mecanico.provider.service.ProviderService;
import com.mecanico.provider.service.InterventionWeatherService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.time.LocalDateTime;

@RestController
@RequestMapping("/api/providers")
@Tag(name = "Provider API", description = "Gestion du catalogue des prestataires automobiles (MS4)")
public class ProviderController {

    private final ProviderService providerService;
    private final InterventionWeatherService weatherService;

    public ProviderController(ProviderService providerService, InterventionWeatherService weatherService) {
        this.providerService = providerService;
        this.weatherService = weatherService;
    }

    @GetMapping("/weather")
    @Operation(summary = "Consulter la prévision météo au lieu de l'intervention, en heure de Tunis")
    public InterventionWeatherService.Weather weather(@RequestParam double lat, @RequestParam double lng,
                                                       @RequestParam LocalDateTime at) {
        return weatherService.forecast(lat, lng, at);
    }

    @GetMapping("/quotes")
    @Operation(summary = "Comparer les prestations ouvertes à une date et heure de Tunis, par tarif estimé",
            description = "Distance et durée du trajet d'approche par la route. En l'absence de trajet, la distance "
                    + "est estimée à vol d'oiseau et la durée est absente.")
    public List<ProviderService.Quote> quotes(@RequestParam com.mecanico.provider.enums.ServiceType service,
            @RequestParam java.time.LocalDateTime at, @RequestParam double lat, @RequestParam double lng,
            @RequestParam(defaultValue = "60") double radiusKm) {
        return providerService.quotes(service, at, lat, lng, radiusKm);
    }

    @PutMapping("/{id}/closures/{date}")
    @Operation(summary = "Déclarer ou lever une fermeture exceptionnelle")
    public ResponseEntity<Void> closure(@PathVariable Long id, @PathVariable java.time.LocalDate date,
                                        @RequestParam boolean closed) {
        providerService.setClosure(id, date, closed);
        return ResponseEntity.noContent().build();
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
