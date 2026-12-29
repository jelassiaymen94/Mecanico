package com.mecanico.review.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "completed_request")
public class CompletedRequest {

    @Id
    @Column(length = 24, nullable = false, columnDefinition = "CHAR(24)")
    private String id;

    @Column(name = "request_id", nullable = false, unique = true)
    private Long requestId;

    @Column(name = "customer_id", nullable = false)
    private Long customerId;

    @Column(name = "provider_id", nullable = false)
    private Long providerId;

    @Column(name = "completed_at", nullable = false)
    private Instant completedAt;

    @Column(name = "review_id", length = 24, columnDefinition = "CHAR(24)")
    private String reviewId;

    protected CompletedRequest() {
    }

    public CompletedRequest(Long requestId, Long customerId, Long providerId, Instant completedAt) {
        this.requestId = requestId;
        this.customerId = customerId;
        this.providerId = providerId;
        this.completedAt = completedAt != null ? completedAt : Instant.now();
    }

    @PrePersist
    void onCreate() {
        if (this.id == null) {
            this.id = UUID.randomUUID().toString().replace("-", "").substring(0, 24);
        }
        if (this.completedAt == null) {
            this.completedAt = Instant.now();
        }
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
