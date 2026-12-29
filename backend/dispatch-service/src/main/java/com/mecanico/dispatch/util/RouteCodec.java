package com.mecanico.dispatch.util;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mecanico.dispatch.dto.RoutePoint;

import java.util.List;

/**
 * Serializes a route geometry as JSON to store it in assignment.route_geometry.
 */
public final class RouteCodec {

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();
    private static final TypeReference<List<RoutePoint>> ROUTE_POINT_LIST = new TypeReference<>() {
    };

    private RouteCodec() {
    }

    public static String encode(List<RoutePoint> points) {
        if (points == null || points.isEmpty()) {
            return null;
        }
        try {
            return OBJECT_MAPPER.writeValueAsString(points);
        } catch (JsonProcessingException exception) {
            throw new IllegalArgumentException("Could not serialize route geometry", exception);
        }
    }

    public static List<RoutePoint> decode(String geometryJson) {
        if (geometryJson == null || geometryJson.isBlank()) {
            return List.of();
        }
        try {
            return OBJECT_MAPPER.readValue(geometryJson, ROUTE_POINT_LIST);
        } catch (JsonProcessingException exception) {
            return List.of();
        }
    }
}
