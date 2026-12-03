package com.mecanico.review.dto;

import com.mecanico.review.domain.Review;
import com.mecanico.review.domain.ReviewReply;
import com.mecanico.review.domain.ReviewSource;
import com.mecanico.review.domain.ReviewStatus;

import java.time.Instant;

public record ReviewResponse(
        String id,
        Long requestId,
        Long customerId,
        Long providerId,
        Integer stars,
        String comment,
        ReviewSource source,
        ReviewStatus status,
        String flagReason,
        String moderationComment,
        Instant createdAt,
        Instant updatedAt,
        ReviewReplyResponse reply
) {
    public static ReviewResponse from(Review review) {
        return from(review, null);
    }

    public static ReviewResponse from(Review review, ReviewReply reply) {
        return new ReviewResponse(
                review.getId(),
                review.getRequestId(),
                review.getCustomerId(),
                review.getProviderId(),
                review.getStars(),
                review.getComment(),
                review.getSource(),
                review.getStatus(),
                review.getFlagReason(),
                review.getModerationComment(),
                review.getCreatedAt(),
                review.getUpdatedAt(),
                reply == null ? null : ReviewReplyResponse.from(reply)
        );
    }
}
