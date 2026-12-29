package com.mecanico.dispatch.dto;

import java.math.BigDecimal;
import java.util.List;

public record RoutePreviewResponse(
        Long providerId,
        List<RoutePoint> points,
        BigDecimal distanceKm,
        int etaMinutes,
        String source
) {
    public static RoutePreviewResponse from(Long providerId, RouteResult result) {
        return new RoutePreviewResponse(
                providerId,
                result.points(),
                result.distanceKm(),
                result.etaMinutes(),
                result.source()
        );
    }
}
