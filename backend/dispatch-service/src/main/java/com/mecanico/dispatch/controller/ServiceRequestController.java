package com.mecanico.dispatch.controller;

import com.mecanico.dispatch.dto.AssignmentRequest;
import com.mecanico.dispatch.dto.PageResponse;
import com.mecanico.dispatch.dto.ServiceRequestCreateRequest;
import com.mecanico.dispatch.dto.ServiceRequestResponse;
import com.mecanico.dispatch.dto.ServiceRequestUpdateRequest;
import com.mecanico.dispatch.dto.TrackingUpdate;
import com.mecanico.dispatch.entity.ServiceRequestStatus;
import com.mecanico.dispatch.service.ServiceRequestService;
import com.mecanico.dispatch.service.TrackingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/v1/service-requests")
@Tag(name = "Service requests", description = "Dispatch requests, assignments and live tracking")
public class ServiceRequestController {

    private final ServiceRequestService serviceRequestService;
    private final TrackingService trackingService;

    public ServiceRequestController(
            ServiceRequestService serviceRequestService,
            TrackingService trackingService
    ) {
        this.serviceRequestService = serviceRequestService;
        this.trackingService = trackingService;
    }

    @PostMapping
    @ApiResponse(responseCode = "201", description = "Successful creation")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a dispatch request")
    public ServiceRequestResponse create(@Valid @RequestBody ServiceRequestCreateRequest request) {
        return serviceRequestService.create(request);
    }

    @GetMapping("/{id}")
    @ApiResponse(responseCode = "200", description = "Successful retrieval")
    @Operation(summary = "Get a dispatch request by id")
    public ServiceRequestResponse get(@PathVariable Long id) {
        return serviceRequestService.get(id);
    }

    @GetMapping
    @ApiResponse(responseCode = "200", description = "Successful listing with pagination")
    @Operation(summary = "List dispatch requests with pagination and filters")
    public PageResponse<ServiceRequestResponse> list(
            @RequestParam(required = false) String customerId,
            @RequestParam(required = false) ServiceRequestStatus status,
            @RequestParam(required = false) Long providerId,
            @ParameterObject @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return serviceRequestService.list(customerId, status, providerId, pageable);
    }

    @PutMapping("/{id}")
    @ApiResponse(responseCode = "200", description = "Successful update")
    @Operation(summary = "Update a dispatch request while it is still requested")
    public ServiceRequestResponse update(
            @PathVariable Long id,
            @Valid @RequestBody ServiceRequestUpdateRequest request
    ) {
        return serviceRequestService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ApiResponse(responseCode = "204", description = "No content")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a requested or cancelled dispatch request")
    public void delete(@PathVariable Long id) {
        serviceRequestService.delete(id);
    }

    @PostMapping("/{id}/assign")
    @ApiResponse(responseCode = "200", description = "Assignment successful")
    @Operation(summary = "Assign an available provider to a dispatch request")
    public ServiceRequestResponse assign(
            @PathVariable Long id,
            @Valid @RequestBody AssignmentRequest request
    ) {
        return serviceRequestService.assign(id, request.providerId());
    }

    @PostMapping("/{id}/start")
    @ApiResponse(responseCode = "200", description = "Trip started")
    @Operation(summary = "Start the provider trip")
    public ServiceRequestResponse start(@PathVariable Long id) {
        return serviceRequestService.start(id);
    }

    @PostMapping("/{id}/arrive")
    @ApiResponse(responseCode = "200", description = "Provider marked as arrived")
    @Operation(summary = "Mark the provider as arrived")
    public ServiceRequestResponse arrive(@PathVariable Long id) {
        return serviceRequestService.arrive(id);
    }

    @PostMapping("/{id}/complete")
    @ApiResponse(responseCode = "200", description = "Dispatch request completed")
    @Operation(summary = "Complete the dispatch request and release the provider")
    public ServiceRequestResponse complete(@PathVariable Long id) {
        return serviceRequestService.complete(id);
    }

    @PostMapping("/{id}/cancel")
    @ApiResponse(responseCode = "200", description = "Dispatch request cancelled")
    @Operation(summary = "Cancel the dispatch request and release the provider")
    public ServiceRequestResponse cancel(@PathVariable Long id) {
        return serviceRequestService.cancel(id);
    }

    @GetMapping(value = "/{id}/tracking", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    @Operation(summary = "Subscribe to live provider position updates (Server-Sent Events)")
    public SseEmitter tracking(@PathVariable Long id) {
        return trackingService.subscribe(id);
    }

    @GetMapping("/{id}/tracking/snapshot")
    @Operation(summary = "Get the current tracking snapshot")
    public TrackingUpdate trackingSnapshot(@PathVariable Long id) {
        return trackingService.getSnapshot(id);
    }
}
