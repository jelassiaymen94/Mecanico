package com.mecanico.review.dto;

import java.time.Instant;

public record EligibleRequestResponse(
        Long requestId,
        Long providerId,
        Instant completedAt
) {
}
