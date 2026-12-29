package com.mecanico.provider.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;

class OpenRouteServiceClientTest {
    @Test
    void requestsProviderToCustomerTripsAndOmitsUnreachableProviders() throws Exception {
        var requestBody = new AtomicReference<String>();
        var authHeader = new AtomicReference<String>();
        var server = startServer(200, """
                {"distances":[[7250],[null]],"durations":[[721],[null]],"metadata":{}}
                """, requestBody, authHeader);
        try {
            var result = clientAt(server).approachTrips(List.of(
                    new OpenRouteServiceClient.Origin(6L, 35.8256, 10.63699),
                    new OpenRouteServiceClient.Origin(7L, 35.82, 10.62)
            ), 35.8330, 10.6370);
            assertEquals(Map.of(6L, new OpenRouteServiceClient.RoadTrip(7.25, 13)), result);
            assertEquals("test-key", authHeader.get());
            var request = new ObjectMapper().readTree(requestBody.get());
            assertEquals("[[10.63699,35.8256],[10.62,35.82],[10.637,35.833]]", request.get("locations").toString());
            assertEquals("[\"0\",\"1\"]", request.get("sources").toString());
            assertEquals("[\"2\"]", request.get("destinations").toString());
            assertEquals("[\"distance\",\"duration\"]", request.get("metrics").toString());
            assertEquals("m", request.get("units").asText());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void returnsNoRouteWhenTheUpstreamIsUnavailable() throws IOException {
        var server = startServer(503, "{}", new AtomicReference<>(), new AtomicReference<>());
        try {
            var result = clientAt(server).approachTrips(List.of(
                    new OpenRouteServiceClient.Origin(6L, 35.8256, 10.63699)
            ), 35.8330, 10.6370);
            assertEquals(Map.of(), result);
        } finally {
            server.stop(0);
        }
    }

    private static OpenRouteServiceClient clientAt(HttpServer server) {
        return new OpenRouteServiceClient(RestClient.builder(), "http://127.0.0.1:" + server.getAddress().getPort(), "test-key");
    }

    private static HttpServer startServer(int status, String response, AtomicReference<String> requestBody,
                                          AtomicReference<String> authHeader) throws IOException {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/openrouteservice/v2/matrix/driving-car", exchange -> {
            try (exchange) {
                authHeader.set(exchange.getRequestHeaders().getFirst("Authorization"));
                requestBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
                byte[] bytes = response.getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(status, bytes.length);
                exchange.getResponseBody().write(bytes);
            }
        });
        server.start();
        return server;
    }
}
