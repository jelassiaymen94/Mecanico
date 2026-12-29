package com.mecanico.provider.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.IntStream;

@Component
public class OpenRouteServiceClient {
    private static final Logger logger = LoggerFactory.getLogger(OpenRouteServiceClient.class);

    private final RestClient client;
    private final String apiKey;

    public OpenRouteServiceClient(RestClient.Builder builder,
                                  @Value("${ors.base-url:https://api.heigit.org}") String baseUrl,
                                  @Value("${ors.api-key:}") String apiKey) {
        this.apiKey = apiKey.strip();
        var requests = new SimpleClientHttpRequestFactory();
        requests.setConnectTimeout(1500);
        requests.setReadTimeout(2500);
        this.client = builder.baseUrl(baseUrl).requestFactory(requests).build();
    }

    public Map<Long, RoadTrip> approachTrips(List<Origin> providers, double latitude, double longitude) {
        if (apiKey.isEmpty() || providers.isEmpty()) return Map.of();

        List<List<Double>> locations = new ArrayList<>();
        providers.forEach(origin -> locations.add(List.of(origin.longitude(), origin.latitude())));
        // Matrix indexes refer to the same list: provider origins first, customer destination last.
        locations.add(List.of(longitude, latitude));
        var request = new MatrixRequest(locations,
                IntStream.range(0, providers.size()).mapToObj(Integer::toString).toList(),
                List.of(Integer.toString(providers.size())), List.of("distance", "duration"), "m");

        MatrixResponse matrix;
        try {
            matrix = client.post()
                    .uri("/openrouteservice/v2/matrix/driving-car")
                    .header(HttpHeaders.AUTHORIZATION, apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(MatrixResponse.class);
        } catch (RestClientException ex) {
            logger.warn("Matrice openrouteservice indisponible ({}), estimation à vol d'oiseau.", ex.getClass().getSimpleName());
            return Map.of();
        }

        if (matrix == null || !matrix.matches(providers.size())) return Map.of();

        Map<Long, RoadTrip> trips = new HashMap<>();
        for (int i = 0; i < providers.size(); i++) {
            Double meters = valueAt(matrix.distances(), i);
            Double seconds = valueAt(matrix.durations(), i);
            if (validMetric(meters) && validMetric(seconds)) {
                trips.put(providers.get(i).providerId(), new RoadTrip(meters / 1000.0, (int) Math.ceil(seconds / 60.0)));
            }
        }
        return trips;
    }

    private static Double valueAt(List<List<Double>> values, int row) {
        var columns = values.get(row);
        return columns != null && columns.size() == 1 ? columns.get(0) : null;
    }

    private static boolean validMetric(Double value) {
        return value != null && Double.isFinite(value) && value >= 0;
    }

    public record Origin(Long providerId, double latitude, double longitude) {}

    public record RoadTrip(double distanceKm, int travelTimeMinutes) {}

    private record MatrixRequest(List<List<Double>> locations, List<String> sources, List<String> destinations,
                                 List<String> metrics, String units) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record MatrixResponse(List<List<Double>> distances, List<List<Double>> durations) {
        boolean matches(int count) {
            return distances != null && durations != null && distances.size() == count && durations.size() == count;
        }
    }
}
