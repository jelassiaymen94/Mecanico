package com.mecanico.review.dto;

import com.mecanico.review.domain.ReviewReply;

import java.time.Instant;

public record ReviewReplyResponse(
        String id,
        String reviewId,
        Long providerId,
        String message,
        Instant repliedAt,
        Instant updatedAt
) {
    public static ReviewReplyResponse from(ReviewReply reply) {
        return new ReviewReplyResponse(
                reply.getId(),
                reply.getReviewId(),
                reply.getProviderId(),
                reply.getMessage(),
                reply.getRepliedAt(),
                reply.getUpdatedAt()
        );
    }
}
