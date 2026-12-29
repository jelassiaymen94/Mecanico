package com.mecanico.provider.service;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class InterventionWeatherServiceTest {
    private final LocalDate today = LocalDate.now(ZoneId.of("Africa/Tunis"));

    @Test
    void readsTheRequestedHourAndIdentifiesHeavyRain() throws IOException {
        var at = today.plusDays(1).atTime(12, 30);
        var query = new AtomicReference<String>();
        var server = startServer(200, """
                {"hourly":{"time":["%sT11:00","%sT12:00"],
                "weather_code":[0,65],"temperature_2m":[17.0,18.5],"precipitation_probability":[0,90]}}
                """.formatted(at.toLocalDate(), at.toLocalDate()), query);
        try {
            var result = serviceAt(server).forecast(36.87, 10.32, at);
            assertEquals(InterventionWeatherService.Status.AVAILABLE, result.status());
            assertEquals(at.withMinute(0), result.forecastAt());
            assertEquals("Forte pluie prévue", result.condition());
            assertEquals(18.5, result.temperatureCelsius());
            assertEquals(90, result.precipitationProbability());
            assertTrue(query.get().contains("timezone=Africa/Tunis"));
            assertTrue(query.get().contains("start_date=" + at.toLocalDate()));
        } finally {
            server.stop(0);
        }
    }

    @Test
    void reportsAnOutageAsWeatherUnavailable() throws IOException {
        var server = startServer(503, "{}", new AtomicReference<>());
        try {
            var result = serviceAt(server).forecast(36.87, 10.32, today.plusDays(1).atTime(12, 30));
            assertEquals(InterventionWeatherService.Status.UNAVAILABLE, result.status());
            assertNull(result.condition());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void skipsTheUpstreamForPastOrDistantInterventions() throws IOException {
        var query = new AtomicReference<String>();
        var server = startServer(200, "{}", query);
        try {
            var service = serviceAt(server);
            for (var date : new LocalDate[]{today.minusDays(1), today.plusDays(9)}) {
                var result = service.forecast(36.87, 10.32, date.atTime(12, 0));
                assertEquals(InterventionWeatherService.Status.OUTSIDE_FORECAST, result.status());
            }
            assertNull(query.get());
        } finally {
            server.stop(0);
        }
    }

    private static InterventionWeatherService serviceAt(HttpServer server) {
        return new InterventionWeatherService(RestClient.builder(), "http://127.0.0.1:" + server.getAddress().getPort());
    }

    private static HttpServer startServer(int status, String body, AtomicReference<String> query) throws IOException {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/forecast", exchange -> {
            try (exchange) {
                query.set(exchange.getRequestURI().getQuery());
                byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(status, bytes.length);
                exchange.getResponseBody().write(bytes);
            }
        });
        server.start();
        return server;
    }
}
