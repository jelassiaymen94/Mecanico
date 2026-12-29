package com.mecanico.dispatch.controller;

import com.mecanico.dispatch.dto.NearbyProviderResponse;
import com.mecanico.dispatch.dto.PageResponse;
import com.mecanico.dispatch.dto.ProviderRequest;
import com.mecanico.dispatch.dto.ProviderResponse;
import com.mecanico.dispatch.dto.RoutePreviewResponse;
import com.mecanico.dispatch.entity.ProviderStatus;
import com.mecanico.dispatch.service.ProviderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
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

import java.util.List;

@RestController
@RequestMapping("/api/v1/providers")
@Tag(name = "Providers", description = "Provider profiles and availability")
@Validated
public class ProviderController {

    private final ProviderService providerService;
    private final double defaultNearbyRadiusKm;

    public ProviderController(
            ProviderService providerService,
            @Value("${app.dispatch.default-nearby-radius-km:20}") double defaultNearbyRadiusKm
    ) {
        this.providerService = providerService;
        this.defaultNearbyRadiusKm = defaultNearbyRadiusKm;
    }

    @PostMapping
    @ApiResponse(responseCode = "201", description = "Successful creation")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a provider")
    public ProviderResponse create(@Valid @RequestBody ProviderRequest request) {
        return providerService.create(request);
    }

    @GetMapping("/{id}")
    @ApiResponse(responseCode = "200", description = "Successful retrieval")
    @Operation(summary = "Get a provider by id")
    public ProviderResponse get(@PathVariable Long id) {
        return providerService.get(id);
    }

    @GetMapping
    @ApiResponse(responseCode = "200", description = "Successful listing with pagination")
    @Operation(summary = "List providers with pagination and status filter")
    public PageResponse<ProviderResponse> list(
            @RequestParam(required = false) ProviderStatus status,
            @ParameterObject @PageableDefault(size = 20, sort = "name", direction = Sort.Direction.ASC) Pageable pageable
    ) {
        return providerService.list(status, pageable);
    }

    @PutMapping("/{id}")
    @ApiResponse(responseCode = "200", description = "Successful update")
    @Operation(summary = "Update a provider")
    public ProviderResponse update(@PathVariable Long id, @Valid @RequestBody ProviderRequest request) {
        return providerService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ApiResponse(responseCode = "204", description = "No content")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a provider")
    public void delete(@PathVariable Long id) {
        providerService.delete(id);
    }

    @GetMapping("/{id}/route-preview")
    @ApiResponse(responseCode = "200", description = "Road route preview from the provider to the target point")
    @ApiResponse(responseCode = "404", description = "Provider not found")
    @Operation(summary = "Preview the road route a provider would follow to reach a pickup point")
    public RoutePreviewResponse routePreview(
            @PathVariable Long id,
            @RequestParam @DecimalMin("-90.0") @DecimalMax("90.0") double targetLat,
            @RequestParam @DecimalMin("-180.0") @DecimalMax("180.0") double targetLng
    ) {
        return providerService.routePreview(id, targetLat, targetLng);
    }

    @GetMapping("/nearby")
    @ApiResponse(responseCode = "200", description = "List of nearby providers")
    @Operation(summary = "List available providers around a pickup point, sorted by distance")
    public List<NearbyProviderResponse> nearby(
            @RequestParam @DecimalMin("-90.0") @DecimalMax("90.0") double lat,
            @RequestParam @DecimalMin("-180.0") @DecimalMax("180.0") double lng,
            @RequestParam(required = false) @DecimalMin("0.1") @DecimalMax("100.0") Double radiusKm,
            @RequestParam(defaultValue = "10") @Min(1) @Max(50) int limit
    ) {
        double effectiveRadiusKm = radiusKm == null ? defaultNearbyRadiusKm : radiusKm;
        return providerService.nearby(lat, lng, effectiveRadiusKm, limit);
    }
}
