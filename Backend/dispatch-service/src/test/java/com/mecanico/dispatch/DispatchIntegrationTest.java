package com.mecanico.dispatch;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class DispatchIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void providerAssignmentAndTrackingFlow() throws Exception {
        String providerJson = """
                {
                  "name": "Karim Assistance",
                  "phone": "+216 70 000 100",
                  "vehicle": "Tow truck",
                  "rating": 4.8,
                  "status": "AVAILABLE",
                  "currentLat": 36.8105,
                  "currentLng": 10.1875
                }
                """;

        MvcResult providerResult = mockMvc.perform(post("/api/v1/providers")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(providerJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("AVAILABLE"))
                .andExpect(jsonPath("$.id").isNumber())
                .andReturn();

        long providerId = readId(providerResult);

        mockMvc.perform(get("/api/v1/providers/nearby")
                        .param("lat", "36.8065")
                        .param("lng", "10.1815")
                        .param("radiusKm", "50")
                        .param("limit", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(providerId))
                .andExpect(jsonPath("$[0].distanceKm").isNumber())
                .andExpect(jsonPath("$[0].etaMinutes").isNumber());

        String requestJson = """
                {
                  "customerId": "customer-1",
                  "serviceType": "TOWING",
                  "pickupLabel": "Tunis centre",
                  "pickupAddress": "Avenue Habib Bourguiba, Tunis",
                  "pickupLat": 36.8065,
                  "pickupLng": 10.1815,
                  "destination": "Garage",
                  "vehicle": "Clio 3",
                  "description": "Engine does not start anymore"
                }
                """;

        MvcResult requestResult = mockMvc.perform(post("/api/v1/service-requests")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("REQUESTED"))
                .andExpect(jsonPath("$.id").isNumber())
                .andReturn();

        long requestId = readId(requestResult);

        mockMvc.perform(post("/api/v1/service-requests/{id}/assign", requestId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"providerId": %d}
                                """.formatted(providerId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ASSIGNED"))
                .andExpect(jsonPath("$.assignment.provider.id").value(providerId))
                .andExpect(jsonPath("$.assignment.distanceKm").isNumber());

        mockMvc.perform(post("/api/v1/service-requests/{id}/start", requestId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("EN_ROUTE"))
                .andExpect(jsonPath("$.assignment.startedAt").exists());

        mockMvc.perform(get("/api/v1/service-requests/{id}/tracking/snapshot", requestId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.requestStatus").value("EN_ROUTE"))
                .andExpect(jsonPath("$.progressPercent").value(0))
                .andExpect(jsonPath("$.etaMinutes").isNumber());

        mockMvc.perform(get("/api/v1/service-requests")
                        .param("customerId", "customer-1")
                        .param("status", "EN_ROUTE")
                        .param("providerId", String.valueOf(providerId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].assignment.provider.id").value(providerId));

        mockMvc.perform(post("/api/v1/service-requests/{id}/arrive", requestId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ARRIVED"))
                .andExpect(jsonPath("$.assignment.progressPercent").value(100));

        mockMvc.perform(post("/api/v1/service-requests/{id}/complete", requestId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"));

        mockMvc.perform(get("/api/v1/providers/{id}", providerId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("AVAILABLE"));
    }

    @Test
    void invalidServiceRequestShouldReturnValidationErrors() throws Exception {
        String invalidRequestJson = """
                {
                  "customerId": "",
                  "serviceType": null,
                  "pickupLabel": "",
                  "pickupAddress": "",
                  "pickupLat": null,
                  "pickupLng": null,
                  "description": "short"
                }
                """;

        mockMvc.perform(post("/api/v1/service-requests")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidRequestJson))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.customerId").exists())
                .andExpect(jsonPath("$.fieldErrors.serviceType").exists())
                .andExpect(jsonPath("$.fieldErrors.pickupLabel").exists())
                .andExpect(jsonPath("$.fieldErrors.description").exists());
    }

    private long readId(MvcResult result) throws Exception {
        JsonNode body = objectMapper.readTree(result.getResponse().getContentAsString());
        return body.get("id").asLong();
    }
}
