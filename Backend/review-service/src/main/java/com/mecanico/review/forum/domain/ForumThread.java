package com.mecanico.review.forum.domain;

import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "forum_threads")
@CompoundIndex(name = "category_status_activity", def = "{'categoryId': 1, 'status': 1, 'lastActivityAt': -1}")
@CompoundIndex(name = "status_activity", def = "{'status': 1, 'lastActivityAt': -1}")
public class ForumThread {

    @Id
    private String id;

    @Indexed
    private String categoryId;

    @Indexed
    private Long authorId;

    private String authorName;

    private String title;

    private String body;

    private ThreadStatus status;

    /** Denormalised count of visible replies, kept in sync on every post mutation. */
    private int replyCount;

    private Instant lastActivityAt;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;

    protected ForumThread() {
    }

    public ForumThread(String categoryId, Long authorId, String authorName, String title, String body) {
        this.categoryId = categoryId;
        this.authorId = authorId;
        this.authorName = authorName;
        this.title = title;
        this.body = body;
        this.status = ThreadStatus.OPEN;
        this.replyCount = 0;
        this.lastActivityAt = Instant.now();
    }

    public void update(String title, String body) {
        this.title = title;
        this.body = body;
        this.lastActivityAt = Instant.now();
    }

    public void changeStatus(ThreadStatus status) {
        this.status = status;
    }

    public String getId() {
        return id;
    }

    public String getCategoryId() {
        return categoryId;
    }

    public Long getAuthorId() {
        return authorId;
    }

    public String getAuthorName() {
        return authorName;
    }

    public String getTitle() {
        return title;
    }

    public String getBody() {
        return body;
    }

    public ThreadStatus getStatus() {
        return status;
    }

    public int getReplyCount() {
        return replyCount;
    }

    public Instant getLastActivityAt() {
        return lastActivityAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
