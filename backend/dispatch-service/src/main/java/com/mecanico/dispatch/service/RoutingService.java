package com.mecanico.dispatch.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mecanico.dispatch.dto.RoutePoint;
import com.mecanico.dispatch.dto.RouteResult;
import com.mecanico.dispatch.util.GeoUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

/**
 * Computes real road routes with an OSRM-compatible engine (public demo servers by default).
 *
 * The geometry returned by OSRM (GeoJSON [lng, lat] points) is converted to RoutePoint(lat, lng).
 * When every configured server fails (offline demo, timeout, quota) the service degrades
 * gracefully to a straight-line DIRECT route so dispatch and tracking keep working.
 */
@Service
public class RoutingService {

    private static final Logger log = LoggerFactory.getLogger(RoutingService.class);
    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();

    private final HttpClient httpClient;
    private final List<String> baseUrls;
    private final Duration timeout;
    private final double averageSpeedKmh;

    @Autowired
    public RoutingService(
            @Value("${app.routing.osrm-base-urls:}") String osrmBaseUrls,
            @Value("${app.routing.timeout-ms:4000}") long timeoutMs,
            @Value("${app.dispatch.average-speed-kmh:30}") double averageSpeedKmh
    ) {
        this(
                HttpClient.newBuilder()
                        .connectTimeout(Duration.ofMillis(Math.max(500L, timeoutMs)))
                        .followRedirects(HttpClient.Redirect.NORMAL)
                        .build(),
                parseBaseUrls(osrmBaseUrls),
                Duration.ofMillis(Math.max(500L, timeoutMs)),
                averageSpeedKmh
        );
    }

    RoutingService(HttpClient httpClient, List<String> baseUrls, Duration timeout, double averageSpeedKmh) {
        this.httpClient = httpClient;
        this.baseUrls = List.copyOf(baseUrls);
        this.timeout = timeout;
        this.averageSpeedKmh = averageSpeedKmh;
    }

    public RouteResult route(double startLat, double startLng, double endLat, double endLng) {
        for (String baseUrl : baseUrls) {
            try {
                RouteResult result = fetchOsrmRoute(baseUrl, startLat, startLng, endLat, endLng);
                log.info("Road route computed by OSRM ({}): {} km, {} min, {} points",
                        baseUrl, result.distanceKm(), result.etaMinutes(), result.points().size());
                return result;
            } catch (InterruptedException exception) {
                Thread.currentThread().interrupt();
                break;
            } catch (Exception exception) {
                log.warn("OSRM routing failed on {}: {}", baseUrl, exception.toString());
            }
        }
        RouteResult fallback = directRoute(startLat, startLng, endLat, endLng);
        log.info("Using DIRECT fallback route: {} km, {} min", fallback.distanceKm(), fallback.etaMinutes());
        return fallback;
    }

    private RouteResult fetchOsrmRoute(
            String baseUrl,
            double startLat,
            double startLng,
            double endLat,
            double endLng
    ) throws Exception {
        String url = baseUrl + "/route/v1/driving/"
                + formatCoordinate(startLng) + "," + formatCoordinate(startLat) + ";"
                + formatCoordinate(endLng) + "," + formatCoordinate(endLat)
                + "?overview=full&geometries=geojson&steps=false";

        HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                .timeout(timeout)
                .header("Accept", "application/json")
                .header("User-Agent", "MecanicoDispatch/1.0 (student project)")
                .GET()
                .build();

        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new IllegalStateException("Unexpected HTTP status " + response.statusCode());
        }

        JsonNode root = OBJECT_MAPPER.readTree(response.body());
        if (!"Ok".equals(root.path("code").asText())) {
            throw new IllegalStateException("OSRM returned code " + root.path("code").asText());
        }

        JsonNode routeNode = root.path("routes").path(0);
        double distanceMeters = routeNode.path("distance").asDouble(-1);
        double durationSeconds = routeNode.path("duration").asDouble(-1);
        if (distanceMeters <= 0 || durationSeconds <= 0) {
            throw new IllegalStateException("OSRM returned an empty route");
        }

        List<RoutePoint> points = new ArrayList<>();
        for (JsonNode coordinate : routeNode.path("geometry").path("coordinates")) {
            if (coordinate.isArray() && coordinate.size() >= 2) {
                points.add(new RoutePoint(coordinate.get(1).asDouble(), coordinate.get(0).asDouble()));
            }
        }
        if (points.size() < 2) {
            throw new IllegalStateException("OSRM returned a geometry with less than 2 points");
        }

        BigDecimal distanceKm = BigDecimal.valueOf(distanceMeters / 1000.0).setScale(2, RoundingMode.HALF_UP);
        int etaMinutes = (int) Math.max(1, Math.ceil(durationSeconds / 60.0));
        return new RouteResult(List.copyOf(points), distanceKm, etaMinutes, "OSRM");
    }

    private RouteResult directRoute(double startLat, double startLng, double endLat, double endLng) {
        double distanceKm = GeoUtils.distanceKm(startLat, startLng, endLat, endLng);
        List<RoutePoint> points = List.of(
                new RoutePoint(startLat, startLng),
                new RoutePoint(endLat, endLng)
        );
        return new RouteResult(
                points,
                GeoUtils.roundedDistanceKm(distanceKm),
                GeoUtils.etaMinutes(distanceKm, averageSpeedKmh),
                "DIRECT"
        );
    }

    private static List<String> parseBaseUrls(String rawBaseUrls) {
        if (rawBaseUrls == null || rawBaseUrls.isBlank()) {
            return List.of();
        }
        return Arrays.stream(rawBaseUrls.split(","))
                .map(String::trim)
                .filter(value -> !value.isEmpty())
                .map(value -> value.endsWith("/") ? value.substring(0, value.length() - 1) : value)
                .toList();
    }

    private static String formatCoordinate(double value) {
        return String.format(Locale.ROOT, "%.6f", value);
    }
}
