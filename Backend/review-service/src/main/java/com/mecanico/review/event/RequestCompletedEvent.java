package com.mecanico.review.event;

import java.time.Instant;

/**
 * Contract published by MS2 Request Service when a request is completed.
 * Payload agreed with MS2:
 * { "requestId": 42, "customerId": 3, "providerId": 7, "completedAt": "2026-01-01T10:00:00Z" }
 */
public record RequestCompletedEvent(
        Long requestId,
        Long customerId,
        Long providerId,
        Instant completedAt
) {
}
