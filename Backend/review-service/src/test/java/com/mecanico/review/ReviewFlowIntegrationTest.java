package com.mecanico.review;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mecanico.review.security.AuthUser;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.testcontainers.containers.MongoDBContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.List;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ReviewFlowIntegrationTest {

    @Container
    static MongoDBContainer mongo = new MongoDBContainer("mongo:7.0");

    @DynamicPropertySource
    static void mongoProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.data.mongodb.uri", mongo::getReplicaSetUrl);
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void completeReviewLifecycle() throws Exception {
        mockMvc.perform(post("/api/internal/requests/completed")
                        .with(as(99L, "ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"requestId":42,"customerId":3,"providerId":7,"completedAt":"2026-01-01T10:00:00Z"}
                                """))
                .andExpect(status().isAccepted());

        String reviewBody = mockMvc.perform(post("/api/reviews")
                        .with(as(3L, "DRIVER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"requestId":42,"stars":5,"comment":"Travail impeccable"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PUBLISHED"))
                .andExpect(jsonPath("$.providerId").value(7))
                .andReturn().getResponse().getContentAsString();
        String reviewId = objectMapper.readTree(reviewBody).get("id").asText();

        mockMvc.perform(post("/api/reviews")
                        .with(as(3L, "DRIVER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"requestId":42,"stars":4,"comment":"Doublon"}
                                """))
                .andExpect(status().isConflict());

        mockMvc.perform(get("/api/reviews/provider/7").with(as(4L, "DRIVER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].stars").value(5));

        mockMvc.perform(get("/api/reviews/provider/7/rating").with(as(4L, "DRIVER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.averageStars").value(5.0))
                .andExpect(jsonPath("$.totalReviews").value(1));

        mockMvc.perform(get("/api/reviews/eligible").with(as(3L, "DRIVER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(put("/api/reviews/{id}/flag", reviewId)
                        .with(as(4L, "DRIVER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reason":"Langage inapproprié"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("FLAGGED"));

        mockMvc.perform(put("/api/reviews/{id}/status", reviewId)
                        .with(as(99L, "ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"PUBLISHED","comment":"Signalement non fondé"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PUBLISHED"));

        mockMvc.perform(post("/api/reviews/{id}/reply", reviewId)
                        .with(as(7L, "PROVIDER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"Merci pour votre confiance"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message").value("Merci pour votre confiance"));

        mockMvc.perform(get("/api/reviews/{id}", reviewId).with(as(4L, "DRIVER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reply.message").value("Merci pour votre confiance"));

        mockMvc.perform(delete("/api/reviews/{id}", reviewId).with(as(3L, "DRIVER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REMOVED"));

        mockMvc.perform(get("/api/reviews/stats").with(as(99L, "ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.byStatus.REMOVED").value(1));
    }

    @Test
    void unauthenticatedRequestIsRejected() throws Exception {
        mockMvc.perform(get("/api/reviews/me"))
                .andExpect(status().isUnauthorized());
    }

    private static RequestPostProcessor as(long id, String role) {
        AuthUser principal = new AuthUser(id, "user" + id + "@mecanico.test", role, "User " + id);
        UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                principal, null, List.of(new SimpleGrantedAuthority("ROLE_" + role)));
        return SecurityMockMvcRequestPostProcessors.authentication(authentication);
    }
}
