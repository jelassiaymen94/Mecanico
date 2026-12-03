package com.mecanico.provider.controller;

import com.mecanico.provider.dto.AvailabilitySlotRequest;
import com.mecanico.provider.entity.AvailabilitySlot;
import com.mecanico.provider.service.AvailabilitySlotService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@CrossOrigin(origins = "*")
@Tag(name = "Availability Slot API", description = "Gestion des disponibilités et horaires d'ouverture")
public class AvailabilitySlotController {

    private final AvailabilitySlotService availabilitySlotService;

    public AvailabilitySlotController(AvailabilitySlotService availabilitySlotService) {
        this.availabilitySlotService = availabilitySlotService;
    }

    @GetMapping("/api/providers/{providerId}/availability")
    @Operation(summary = "Lister les créneaux horaires d'un prestataire")
    public ResponseEntity<List<AvailabilitySlot>> getSlotsByProviderId(@PathVariable Long providerId) {
        return ResponseEntity.ok(availabilitySlotService.getSlotsByProviderId(providerId));
    }

    @PostMapping("/api/providers/{providerId}/availability")
    @Operation(summary = "Ajouter un créneau horaire pour un jour")
    public ResponseEntity<AvailabilitySlot> addSlot(
            @PathVariable Long providerId,
            @Valid @RequestBody AvailabilitySlotRequest request) {
        return new ResponseEntity<>(availabilitySlotService.addSlot(providerId, request), HttpStatus.CREATED);
    }

    @PutMapping("/api/providers/{providerId}/availability/weekly")
    @Operation(summary = "Remplacer l'ensemble de la grille horaire hebdomadaire")
    public ResponseEntity<List<AvailabilitySlot>> setWeeklySlots(
            @PathVariable Long providerId,
            @Valid @RequestBody List<AvailabilitySlotRequest> requests) {
        return ResponseEntity.ok(availabilitySlotService.setWeeklySlots(providerId, requests));
    }

    @PutMapping("/api/availability/{id}")
    @Operation(summary = "Modifier un créneau horaire")
    public ResponseEntity<AvailabilitySlot> updateSlot(
            @PathVariable Long id,
            @Valid @RequestBody AvailabilitySlotRequest request) {
        return ResponseEntity.ok(availabilitySlotService.updateSlot(id, request));
    }

    @DeleteMapping("/api/availability/{id}")
    @Operation(summary = "Supprimer un créneau horaire")
    public ResponseEntity<Void> deleteSlot(@PathVariable Long id) {
        availabilitySlotService.deleteSlot(id);
        return ResponseEntity.noContent().build();
    }
}
