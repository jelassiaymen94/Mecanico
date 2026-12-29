package com.mecanico.dispatch.dto;

import com.mecanico.dispatch.entity.Assignment;
import com.mecanico.dispatch.entity.ServiceRequest;
import com.mecanico.dispatch.entity.ServiceRequestStatus;

import java.time.Instant;

public record TrackingUpdate(
        Long requestId,
        Long assignmentId,
        Long providerId,
        String providerName,
        ServiceRequestStatus requestStatus,
        double latitude,
        double longitude,
        int progressPercent,
        int etaMinutes,
        Instant recordedAt
) {
    public static TrackingUpdate from(ServiceRequest request, Assignment assignment) {
        return new TrackingUpdate(
                request.getId(),
                assignment.getId(),
                assignment.getProvider().getId(),
                assignment.getProvider().getName(),
                request.getStatus(),
                assignment.getCurrentLat(),
                assignment.getCurrentLng(),
                assignment.getProgressPercent(),
                assignment.getEtaMinutes(),
                assignment.getUpdatedAt()
        );
    }
}
