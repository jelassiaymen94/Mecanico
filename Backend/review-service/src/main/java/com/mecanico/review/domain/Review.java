package com.mecanico.review.domain;

import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "reviews")
@CompoundIndex(name = "provider_status_created", def = "{'providerId': 1, 'status': 1, 'createdAt': -1}")
public class Review {

    @Id
    private String id;

    /** One review per completed request; the unique index enforces the rule. */
    @Indexed(unique = true)
    private Long requestId;

    @Indexed
    private Long customerId;

    @Indexed
    private Long providerId;

    private Integer stars;

    private String comment;

    private ReviewSource source;

    private ReviewStatus status;

    private String flagReason;

    private Long flaggedBy;

    private Instant flaggedAt;

    private String moderationComment;

    private Long moderatedBy;

    private Instant moderatedAt;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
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
