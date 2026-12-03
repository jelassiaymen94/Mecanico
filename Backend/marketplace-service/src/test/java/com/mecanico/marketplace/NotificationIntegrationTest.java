package com.mecanico.marketplace;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class NotificationIntegrationTest {

    private static final String LISTING_TEMPLATE = """
            {
              "sellerId": "seller-1",
              "title": "Alternator",
              "description": "Refurbished alternator",
              "category": "ELECTRICAL",
              "brand": "Valeo",
              "compatibleModels": "Golf 6",
              "condition": "USED",
              "price": %s,
              "quantity": 1,
              "city": "Tunis"
            }
            """;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void settingsWatchAndPriceDropFlow() throws Exception {
        mockMvc.perform(get("/api/v1/users/buyer-1/notification-settings"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(true))
                .andExpect(jsonPath("$.priceDropAlerts").value(true))
                .andExpect(jsonPath("$.inAppEnabled").value(true))
                .andExpect(jsonPath("$.emailEnabled").value(false));

        mockMvc.perform(put("/api/v1/users/buyer-1/notification-settings")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(settings(true, null)))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/v1/users/buyer-1/notification-settings")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(settings(true, "\"buyer@example.com\"")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.emailEnabled").value(true))
                .andExpect(jsonPath("$.minChangePercent").value(10.0));

        mockMvc.perform(post("/api/v1/users/buyer-1/notification-settings/test"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[*].status", org.hamcrest.Matchers.everyItem(org.hamcrest.Matchers.is("SENT"))));

        long listingId = objectMapper.readTree(mockMvc.perform(post("/api/v1/listings")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(LISTING_TEMPLATE.formatted("200.00")))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString()).get("id").asLong();

        String watchJson = "{\"listingId\": " + listingId + "}";
        long watchId = objectMapper.readTree(mockMvc.perform(post("/api/v1/users/buyer-1/price-watches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(watchJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.currentPrice").value(200.0))
                .andReturn().getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/v1/users/buyer-1/price-watches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(watchJson))
                .andExpect(status().isConflict());

        // 2.5% drop: below the 10% threshold, no alert.
        mockMvc.perform(put("/api/v1/listings/" + listingId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(LISTING_TEMPLATE.formatted("195.00")))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/users/buyer-1/notifications/unread-count"))
                .andExpect(jsonPath("$.count").value(0));

        // 20% drop: alert on in-app and email.
        mockMvc.perform(put("/api/v1/listings/" + listingId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(LISTING_TEMPLATE.formatted("156.00")))
                .andExpect(status().isOk());

        String inbox = mockMvc.perform(get("/api/v1/users/buyer-1/notifications"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].type").value("PRICE_DROP"))
                .andExpect(jsonPath("$.content[0].channel").value("IN_APP"))
                .andExpect(jsonPath("$.content[0].read").value(false))
                .andReturn().getResponse().getContentAsString();
        long notificationId = objectMapper.readTree(inbox).get("content").get(0).get("id").asLong();

        mockMvc.perform(get("/api/v1/users/buyer-1/notifications").param("channel", "EMAIL"))
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].status").value("SENT"));

        mockMvc.perform(get("/api/v1/users/buyer-1/notifications/unread-count"))
                .andExpect(jsonPath("$.count").value(1));

        mockMvc.perform(patch("/api/v1/users/other-user/notifications/" + notificationId + "/read"))
                .andExpect(status().isNotFound());
        mockMvc.perform(patch("/api/v1/users/buyer-1/notifications/" + notificationId + "/read"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.read").value(true));

        mockMvc.perform(delete("/api/v1/users/buyer-1/price-watches/" + watchId))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/v1/users/buyer-1/price-watches"))
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void watchingUnknownListingReturnsNotFound() throws Exception {
        mockMvc.perform(post("/api/v1/users/buyer-1/price-watches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"listingId\": 999999}"))
                .andExpect(status().isNotFound());
    }

    private static String settings(boolean emailEnabled, String email) {
        return """
                {
                  "enabled": true,
                  "priceDropAlerts": true,
                  "priceIncreaseAlerts": false,
                  "minChangePercent": 10.00,
                  "inAppEnabled": true,
                  "emailEnabled": %s,
                  "email": %s
                }
                """.formatted(emailEnabled, email);
    }
}
