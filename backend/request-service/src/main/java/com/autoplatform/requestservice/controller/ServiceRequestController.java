package com.autoplatform.requestservice.controller;

import com.autoplatform.requestservice.dto.ChangeStatusDto;
import com.autoplatform.requestservice.dto.CreateRequestDto;
import com.autoplatform.requestservice.dto.RequestDetailsDto;
import com.autoplatform.requestservice.dto.RequestStatusHistoryDto;
import com.autoplatform.requestservice.dto.RequestSummaryDto;
import com.autoplatform.requestservice.dto.UpdateRequestDto;
import com.autoplatform.requestservice.entity.RequestCategory;
import com.autoplatform.requestservice.entity.RequestStatus;
import com.autoplatform.requestservice.service.ServiceRequestService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import java.net.URI;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/requests")
@Tag(name = "Service Requests", description = "Create and manage vehicle service requests")
public class ServiceRequestController {

    private final ServiceRequestService service;

    public ServiceRequestController(ServiceRequestService service) {
        this.service = service;
    }

    @PostMapping
    @Operation(summary = "Create a request")
    public ResponseEntity<RequestDetailsDto> create(@Valid @RequestBody CreateRequestDto dto) {
        RequestDetailsDto created = service.create(dto);
        return ResponseEntity.created(URI.create("/api/requests/" + created.request().id())).body(created);
    }

    @GetMapping
    @Operation(summary = "List requests with optional filters and pagination")
    public Page<RequestSummaryDto> list(
            @Parameter(description = "Filter by status") @RequestParam(required = false) RequestStatus status,
            @Parameter(description = "Filter by category") @RequestParam(required = false) RequestCategory category,
            @RequestParam(required = false) String customerId,
            @RequestParam(required = false) Long vehicleId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) int size) {
        return service.findFiltered(status, category, customerId, vehicleId,
                PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt")));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get request details and status history")
    public RequestDetailsDto getById(@PathVariable Long id) {
        return service.getById(id);
    }

    @GetMapping("/customer/{customerId}")
    @Operation(summary = "Get all requests for a customer")
    public List<RequestSummaryDto> byCustomer(@PathVariable String customerId) {
        return service.findByCustomer(customerId);
    }

    @GetMapping("/vehicle/{vehicleId}")
    @Operation(summary = "Get all requests for a vehicle")
    public List<RequestSummaryDto> byVehicle(@PathVariable Long vehicleId) {
        return service.findByVehicle(vehicleId);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a request while it is still CREATED")
    public RequestDetailsDto update(
            @PathVariable Long id, @Valid @RequestBody UpdateRequestDto dto) {
        return service.update(id, dto);
    }

    @PutMapping("/{id}/status")
    @Operation(summary = "Change request status")
    public RequestDetailsDto changeStatus(
            @PathVariable Long id,
            @Valid @RequestBody ChangeStatusDto dto,
            @RequestParam(defaultValue = "false") boolean force) {
        return service.changeStatus(id, dto, force);
    }

    @PutMapping("/{id}/assign/{providerId}")
    @Operation(summary = "Assign a provider and transition to ASSIGNED")
    public RequestDetailsDto assign(@PathVariable Long id, @PathVariable Long providerId) {
        return service.assign(id, providerId);
    }

    @GetMapping("/{id}/history")
    @Operation(summary = "Get request status history")
    public List<RequestStatusHistoryDto> history(@PathVariable Long id) {
        return service.getHistory(id);
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Cancel a request when its current state allows cancellation")
    public RequestDetailsDto cancel(@PathVariable Long id) {
        return service.cancel(id);
    }

    @GetMapping("/stats")
    @Operation(summary = "Count requests grouped by status")
    public Map<RequestStatus, Long> stats() {
        return service.getStats();
    }
}
