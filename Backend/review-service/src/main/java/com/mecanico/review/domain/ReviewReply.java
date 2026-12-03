package com.mecanico.review.domain;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "review_replies")
public class ReviewReply {

    @Id
    private String id;

    /** One reply per review. */
    @Indexed(unique = true)
    private String reviewId;

    private Long providerId;

    private String message;

    private Instant repliedAt;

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
