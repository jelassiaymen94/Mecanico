package com.mecanico.dispatch.dto;

import com.mecanico.dispatch.entity.Assignment;
import com.mecanico.dispatch.util.RouteCodec;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record AssignmentResponse(
        Long id,
        ProviderSummary provider,
        BigDecimal distanceKm,
        int etaMinutes,
        int progressPercent,
        double currentLat,
        double currentLng,
        String routingSource,
        List<RoutePoint> route,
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
                assignment.getRoutingSource(),
                RouteCodec.decode(assignment.getRouteGeometry()),
                assignment.getAssignedAt(),
                assignment.getStartedAt()
        );
    }
}
