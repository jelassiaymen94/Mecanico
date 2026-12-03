package com.mecanico.review.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "review_reply")
public class ReviewReply {

    @Id
    @Column(length = 24, nullable = false, columnDefinition = "CHAR(24)")
    private String id;

    @Column(name = "review_id", length = 24, nullable = false, unique = true, columnDefinition = "CHAR(24)")
    private String reviewId;

    @Column(name = "provider_id", nullable = false)
    private Long providerId;

    @Column(nullable = false, length = 1000)
    private String message;

    @Column(name = "replied_at", nullable = false)
    private Instant repliedAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected ReviewReply() {
    }

    public ReviewReply(String reviewId, Long providerId, String message) {
        this.reviewId = reviewId;
        this.providerId = providerId;
        this.message = message;
        this.repliedAt = Instant.now();
        this.updatedAt = this.repliedAt;
    }

    @PrePersist
    void onCreate() {
        if (this.id == null) {
            this.id = UUID.randomUUID().toString().replace("-", "").substring(0, 24);
        }
        Instant now = Instant.now();
        if (this.repliedAt == null) {
            this.repliedAt = now;
        }
        if (this.updatedAt == null) {
            this.updatedAt = now;
        }
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public void updateMessage(String message) {
        this.message = message;
        this.updatedAt = Instant.now();
    }

    public String getId() {
        return id;
    }

    public String getReviewId() {
        return reviewId;
    }

    public Long getProviderId() {
        return providerId;
    }

    public String getMessage() {
        return message;
    }

    public Instant getRepliedAt() {
        return repliedAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
