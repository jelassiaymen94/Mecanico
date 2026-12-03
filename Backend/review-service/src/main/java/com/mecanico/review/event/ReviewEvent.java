package com.mecanico.review.event;

import com.mecanico.review.domain.Review;

import java.time.Instant;

/**
 * Event consumed by MS4 (provider rating) and optionally MS6 (reputation).
 * Routing keys: review.created, review.updated.
 */
public record ReviewEvent(
        String eventType,
        String reviewId,
        Long requestId,
        Long customerId,
        Long providerId,
        Integer stars,
        String status,
        Instant occurredAt
) {
    public static ReviewEvent of(String eventType, Review review) {
        return new ReviewEvent(
                eventType,
                review.getId(),
                review.getRequestId(),
                review.getCustomerId(),
                review.getProviderId(),
                review.getStars(),
                review.getStatus().name(),
                Instant.now()
        );
    }
}
