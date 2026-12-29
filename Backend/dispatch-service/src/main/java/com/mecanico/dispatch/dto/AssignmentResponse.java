package com.mecanico.dispatch.dto;

import com.mecanico.dispatch.entity.Assignment;

import java.math.BigDecimal;
import java.time.Instant;

public record AssignmentResponse(
        Long id,
        ProviderSummary provider,
        BigDecimal distanceKm,
        int etaMinutes,
        int progressPercent,
        double currentLat,
        double currentLng,
        Instant assignedAt,
        Instant startedAt
) {
    public static AssignmentResponse from(Assignment assignment) {
        return new AssignmentResponse(
                assignment.getId(),
                ProviderSummary.from(assignment.getProvider()),
                assignment.getDistanceKm(),
                assignment.getEtaMinutes(),
                assignment.getProgressPercent(),
                assignment.getCurrentLat(),
                assignment.getCurrentLng(),
                assignment.getAssignedAt(),
                assignment.getStartedAt()
        );
    }
}
