package com.mecanico.review.domain;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

/**
 * Ledger of completed requests (fed by the MS2 RequestCompleted event).
 * It materialises the "right to review": one review per completed request.
 */
@Document(collection = "completed_requests")
public class CompletedRequest {

    @Id
    private String id;

    @Indexed(unique = true)
    private Long requestId;

    @Indexed
    private Long customerId;

    private Long providerId;

    private Instant completedAt;

    private String reviewId;

    protected CompletedRequest() {
    }

    public CompletedRequest(Long requestId, Long customerId, Long providerId, Instant completedAt) {
        this.requestId = requestId;
        this.customerId = customerId;
        this.providerId = providerId;
        this.completedAt = completedAt != null ? completedAt : Instant.now();
    }

    public void markReviewed(String reviewId) {
        this.reviewId = reviewId;
    }

    public String getId() {
        return id;
    }

    public Long getRequestId() {
        return requestId;
    }

    public Long getCustomerId() {
        return customerId;
    }

    public Long getProviderId() {
        return providerId;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }

    public String getReviewId() {
        return reviewId;
    }

    public boolean isReviewed() {
        return reviewId != null;
    }
}
