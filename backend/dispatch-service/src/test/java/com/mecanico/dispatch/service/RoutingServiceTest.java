package com.mecanico.dispatch.service;

import com.mecanico.dispatch.dto.RoutePoint;
import com.mecanico.dispatch.dto.RouteResult;
import com.mecanico.dispatch.util.GeoUtils;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.InetSocketAddress;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

class RoutingServiceTest {

    private HttpServer server;
    private String baseUrl;

    @BeforeEach
    void startServer() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.start();
        baseUrl = "http://127.0.0.1:" + server.getAddress().getPort();
    }

    @AfterEach
    void stopServer() {
        server.stop(0);
    }

    @Test
    void routeShouldParseOsrmGeometryMetricsAndWaypoints() {
        AtomicReference<String> requestedPath = new AtomicReference<>();
        respondWith(200, """
                {
                  "code": "Ok",
                  "routes": [
                    {
                      "distance": 942.4,
                      "duration": 67.4,
                      "geometry": {
                        "type": "LineString",
                        "coordinates": [
                          [10.187584, 36.810502],
                          [10.187600, 36.809000],
                          [10.1813795, 36.8063666]
                        ]
                      }
                    }
                  ]
                }
                """, requestedPath);

        RoutingService routingService = new RoutingService(
                HttpClient.newHttpClient(),
                List.of(baseUrl),
                Duration.ofSeconds(3),
                30.0
        );

        RouteResult result = routingService.route(36.8105, 10.1875, 36.8065, 10.1815);

        assertThat(result.source()).isEqualTo("OSRM");
        assertThat(result.distanceKm()).isEqualByComparingTo("0.94");
        assertThat(result.etaMinutes()).isEqualTo(2);
        assertThat(result.points()).hasSize(3);
        RoutePoint first = result.points().get(0);
        RoutePoint last = result.points().get(2);
        assertThat(first.lat()).isEqualTo(36.810502);
        assertThat(first.lng()).isEqualTo(10.187584);
        assertThat(last.lat()).isEqualTo(36.8063666);
        assertThat(last.lng()).isEqualTo(10.1813795);
        assertThat(requestedPath.get()).startsWith("/route/v1/driving/10.187500,36.810500;10.181500,36.806500");
        assertThat(requestedPath.get()).contains("overview=full").contains("geometries=geojson");
    }

    @Test
    void routeShouldFallBackToDirectWhenOsrmFails() {
        respondWith(503, "Service unavailable", null);
        RoutingService routingService = new RoutingService(
                HttpClient.newHttpClient(),
                List.of(baseUrl),
                Duration.ofSeconds(3),
                30.0
        );

        RouteResult result = routingService.route(36.8105, 10.1875, 36.8065, 10.1815);

        double expectedDistanceKm = GeoUtils.distanceKm(36.8105, 10.1875, 36.8065, 10.1815);
        assertThat(result.source()).isEqualTo("DIRECT");
        assertThat(result.distanceKm()).isEqualByComparingTo(GeoUtils.roundedDistanceKm(expectedDistanceKm));
        assertThat(result.etaMinutes()).isEqualTo(GeoUtils.etaMinutes(expectedDistanceKm, 30.0));
        assertThat(result.points()).containsExactly(
                new RoutePoint(36.8105, 10.1875),
                new RoutePoint(36.8065, 10.1815)
        );
    }

    @Test
    void routeShouldFallBackToDirectWhenOsrmReturnsNoRoute() {
        respondWith(200, """
                {"code": "NoRoute", "routes": []}
                """, null);
        RoutingService routingService = new RoutingService(
                HttpClient.newHttpClient(),
                List.of(baseUrl),
                Duration.ofSeconds(3),
                30.0
        );

        RouteResult result = routingService.route(36.8105, 10.1875, 36.8065, 10.1815);

        assertThat(result.source()).isEqualTo("DIRECT");
        assertThat(result.points()).hasSize(2);
    }

    private void respondWith(int status, String body, AtomicReference<String> requestedPath) {
        server.createContext("/", exchange -> {
            if (requestedPath != null) {
                requestedPath.set(exchange.getRequestURI().toString());
            }
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, bytes.length);
            try (OutputStream output = exchange.getResponseBody()) {
                output.write(bytes);
            }
        });
    }

    @SuppressWarnings("unused")
    private static int unusedHttpConstant() {
        return HttpURLConnection.HTTP_OK;
    }
}
