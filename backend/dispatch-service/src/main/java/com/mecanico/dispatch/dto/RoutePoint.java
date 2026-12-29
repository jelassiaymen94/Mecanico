package com.mecanico.dispatch.dto;

/**
 * A latitude/longitude waypoint of a road route geometry.
 */
public record RoutePoint(
        double lat,
        double lng
) {
}
