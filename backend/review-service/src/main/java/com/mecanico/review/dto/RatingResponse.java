package com.mecanico.review.dto;

public record RatingResponse(
        Long providerId,
        double averageStars,
        long totalReviews
) {
}
