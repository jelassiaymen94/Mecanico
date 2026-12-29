package com.mecanico.dispatch.dto;

import com.mecanico.dispatch.entity.ServiceRequest;
import com.mecanico.dispatch.entity.ServiceRequestStatus;
import com.mecanico.dispatch.entity.ServiceType;

import java.time.Instant;

public record ServiceRequestResponse(
        Long id,
        String customerId,
        String contactEmail,
        ServiceType serviceType,
        String pickupLabel,
        String pickupAddress,
        double pickupLat,
        double pickupLng,
        String destination,
        String vehicle,
        String description,
        ServiceRequestStatus status,
        AssignmentResponse assignment,
        Instant createdAt,
        Instant updatedAt
) {
    public static ServiceRequestResponse from(ServiceRequest request) {
        AssignmentResponse assignment = request.getAssignment() == null
                ? null
                : AssignmentResponse.from(request.getAssignment());

        return new ServiceRequestResponse(
                request.getId(),
                request.getCustomerId(),
                request.getContactEmail(),
                request.getServiceType(),
                request.getPickupLabel(),
                request.getPickupAddress(),
                request.getPickupLat(),
                request.getPickupLng(),
                request.getDestination(),
                request.getVehicle(),
                request.getDescription(),
                request.getStatus(),
                assignment,
                request.getCreatedAt(),
                request.getUpdatedAt()
        );
    }
}
