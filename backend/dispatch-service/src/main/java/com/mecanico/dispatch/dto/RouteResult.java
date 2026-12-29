package com.mecanico.dispatch.dto;

import java.math.BigDecimal;
import java.util.List;

/**
 * Result of a road routing computation.
 * source is "OSRM" when the geometry comes from a routing engine, "DIRECT" for the straight-line fallback.
 */
public record RouteResult(
        List<RoutePoint> points,
        BigDecimal distanceKm,
        int etaMinutes,
        String source
) {
}
