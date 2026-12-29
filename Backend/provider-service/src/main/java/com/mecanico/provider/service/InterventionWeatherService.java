package com.mecanico.provider.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Service
public class InterventionWeatherService {
    private static final Logger logger = LoggerFactory.getLogger(InterventionWeatherService.class);
    private static final ZoneId TUNIS = ZoneId.of("Africa/Tunis");
    private static final int FORECAST_DAYS = 7;
    private final RestClient client;

    public InterventionWeatherService(RestClient.Builder builder,
                                      @Value("${weather.base-url:https://api.open-meteo.com}") String baseUrl) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(1500);
        factory.setReadTimeout(2500);
        client = builder.baseUrl(baseUrl).requestFactory(factory).build();
    }

    public Weather forecast(double lat, double lng, LocalDateTime at) {
        if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) {
            throw new IllegalArgumentException("Coordonnées du lieu d'intervention invalides.");
        }
        var now = LocalDateTime.now(TUNIS).truncatedTo(ChronoUnit.MINUTES);
        var hour = at.truncatedTo(ChronoUnit.HOURS);
        if (at.isBefore(now) || at.toLocalDate().isAfter(now.toLocalDate().plusDays(FORECAST_DAYS))) {
            return new Weather(Status.OUTSIDE_FORECAST, hour, null, null, null);
        }

        Forecast response;
        try {
            response = client.get().uri(uri -> uri.path("/v1/forecast")
                            .queryParam("latitude", lat)
                            .queryParam("longitude", lng)
                            .queryParam("timezone", TUNIS.getId())
                            .queryParam("start_date", hour.toLocalDate())
                            .queryParam("end_date", hour.toLocalDate())
                            .queryParam("hourly", "weather_code,temperature_2m,precipitation_probability")
                            .build())
                    .retrieve().body(Forecast.class);
        } catch (RestClientException ex) {
            logger.warn("Prévision Open-Meteo indisponible ({}).", ex.getClass().getSimpleName());
            return new Weather(Status.UNAVAILABLE, hour, null, null, null);
        }
        if (response == null || response.hourly() == null || response.hourly().time() == null) {
            return new Weather(Status.UNAVAILABLE, hour, null, null, null);
        }
        Hourly hourly = response.hourly();
        int index = hourly.time().indexOf(hour.toString());
        Integer code = valueAt(hourly.weatherCodes(), index);
        if (code == null) return new Weather(Status.UNAVAILABLE, hour, null, null, null);
        return new Weather(Status.AVAILABLE, hour, condition(code),
                valueAt(hourly.temperatures(), index), valueAt(hourly.precipitationProbabilities(), index));
    }

    private static <T> T valueAt(List<T> values, int index) {
        return values != null && index >= 0 && index < values.size() ? values.get(index) : null;
    }

    private static String condition(int code) {
        return switch (code) {
            case 0, 1 -> "Ciel dégagé";
            case 2, 3 -> "Ciel nuageux";
            case 45, 48 -> "Brouillard prévu";
            case 51, 53, 55 -> "Bruine prévue";
            case 56, 57, 66, 67 -> "Pluie verglaçante prévue";
            case 61, 63 -> "Pluie prévue";
            case 65 -> "Forte pluie prévue";
            case 71, 73, 75, 77, 85, 86 -> "Neige prévue";
            case 80, 81 -> "Averses prévues";
            case 82 -> "Fortes averses prévues";
            case 95, 96, 99 -> "Orage prévu";
            default -> "Conditions météo disponibles";
        };
    }

    public enum Status { AVAILABLE, OUTSIDE_FORECAST, UNAVAILABLE }

    public record Weather(Status status, LocalDateTime forecastAt, String condition,
                          Double temperatureCelsius, Integer precipitationProbability) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record Forecast(Hourly hourly) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record Hourly(List<String> time,
                          @JsonProperty("weather_code") List<Integer> weatherCodes,
                          @JsonProperty("temperature_2m") List<Double> temperatures,
                          @JsonProperty("precipitation_probability") List<Integer> precipitationProbabilities) {}
}
