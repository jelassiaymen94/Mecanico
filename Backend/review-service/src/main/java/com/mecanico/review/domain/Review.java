package com.mecanico.review.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "review")
public class Review {

    @Id
    @Column(length = 24, nullable = false, columnDefinition = "CHAR(24)")
    private String id;

    @Column(name = "request_id", nullable = false, unique = true)
    private Long requestId;

    @Column(name = "customer_id", nullable = false)
    private Long customerId;

    @Column(name = "provider_id", nullable = false)
    private Long providerId;

    @Column(nullable = false, columnDefinition = "TINYINT")
    private Integer stars;

    @Column(length = 1000)
    private String comment;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ReviewSource source;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ReviewStatus status;

    @Column(name = "flag_reason", length = 255)
    private String flagReason;

    @Column(name = "flagged_by")
    private Long flaggedBy;

    @Column(name = "flagged_at")
    private Instant flaggedAt;

    @Column(name = "moderation_comment", length = 500)
    private String moderationComment;

    @Column(name = "moderated_by")
    private Long moderatedBy;

    @Column(name = "moderated_at")
    private Instant moderatedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Review() {
    }

    public Review(Long requestId, Long customerId, Long providerId, Integer stars, String comment,
                  ReviewSource source, ReviewStatus status) {
        this.requestId = requestId;
        this.customerId = customerId;
        this.providerId = providerId;
        this.stars = stars;
        this.comment = comment;
        this.source = source;
        this.status = status;
    }

    @PrePersist
    void onCreate() {
        if (this.id == null) {
            this.id = UUID.randomUUID().toString().replace("-", "").substring(0, 24);
        }
        Instant now = Instant.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public void applyContent(Integer stars, String comment) {
        this.stars = stars;
        this.comment = comment;
    }

    public void flag(String reason, Long userId) {
        this.status = ReviewStatus.FLAGGED;
        this.flagReason = reason;
        this.flaggedBy = userId;
        this.flaggedAt = Instant.now();
    }

    public void moderate(ReviewStatus nextStatus, String comment, Long adminId) {
        this.status = nextStatus;
        this.moderationComment = comment;
        this.moderatedBy = adminId;
        this.moderatedAt = Instant.now();
    }

    public void remove(Long userId, String comment) {
        moderate(ReviewStatus.REMOVED, comment, userId);
    }

    public boolean isEditable() {
        return status == ReviewStatus.PENDING || status == ReviewStatus.PUBLISHED;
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

    public Integer getStars() {
        return stars;
    }

    public String getComment() {
        return comment;
    }

    public ReviewSource getSource() {
        return source;
    }

    public ReviewStatus getStatus() {
        return status;
    }

    public String getFlagReason() {
        return flagReason;
    }

    public Long getFlaggedBy() {
        return flaggedBy;
    }

    public Instant getFlaggedAt() {
        return flaggedAt;
    }

    public String getModerationComment() {
        return moderationComment;
    }

    public Long getModeratedBy() {
        return moderatedBy;
    }

    public Instant getModeratedAt() {
        return moderatedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
