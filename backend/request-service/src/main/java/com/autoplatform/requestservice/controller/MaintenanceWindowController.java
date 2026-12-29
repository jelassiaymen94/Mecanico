package com.autoplatform.requestservice.controller;

import com.autoplatform.requestservice.dto.ChangeMaintenanceWindowStatusDto;
import com.autoplatform.requestservice.dto.AssignMaintenanceWindowProvidersDto;
import com.autoplatform.requestservice.dto.CreateMaintenanceWindowDto;
import com.autoplatform.requestservice.dto.MaintenanceWindowDto;
import com.autoplatform.requestservice.dto.MaintenanceWindowSuggestionDto;
import com.autoplatform.requestservice.entity.MaintenanceWindowStatus;
import com.autoplatform.requestservice.service.MaintenanceWindowService;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/requests/maintenance-windows")
public class MaintenanceWindowController {

    private final MaintenanceWindowService service;

    public MaintenanceWindowController(MaintenanceWindowService service) {
        this.service = service;
    }

    @GetMapping
    public List<MaintenanceWindowDto> list(
            @RequestParam(required = false) String customerId,
            @RequestParam(required = false) MaintenanceWindowStatus status) {
        return service.list(customerId, status);
    }

    @GetMapping("/{id}")
    public MaintenanceWindowDto get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping
    public ResponseEntity<MaintenanceWindowDto> create(@Valid @RequestBody CreateMaintenanceWindowDto dto) {
        MaintenanceWindowDto created = service.create(dto);
        return ResponseEntity.created(URI.create("/api/requests/maintenance-windows/" + created.id()))
                .body(created);
    }

    @PutMapping("/{id}/status")
    public MaintenanceWindowDto changeStatus(
            @PathVariable Long id,
            @Valid @RequestBody ChangeMaintenanceWindowStatusDto dto) {
        return service.changeStatus(id, dto.status());
    }

    @PutMapping("/{id}/providers")
    public MaintenanceWindowDto assignProviders(
            @PathVariable Long id,
            @Valid @RequestBody AssignMaintenanceWindowProvidersDto dto) {
        return service.assignProviders(id, dto);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/requests/{requestId}/suggestions")
    public List<MaintenanceWindowSuggestionDto> suggestForRequest(@PathVariable Long requestId) {
        return service.suggestForRequest(requestId);
    }

    @PostMapping("/{windowId}/requests/{requestId}")
    public MaintenanceWindowDto addRequest(
            @PathVariable Long windowId,
            @PathVariable Long requestId) {
        return service.addRequest(windowId, requestId);
    }
}
