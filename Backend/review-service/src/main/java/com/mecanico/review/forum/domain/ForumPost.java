package com.mecanico.review.forum.domain;

import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "forum_posts")
@CompoundIndex(name = "thread_created", def = "{'threadId': 1, 'createdAt': 1}")
public class ForumPost {

    @Id
    private String id;

    @Indexed
    private String threadId;

    @Indexed
    private Long authorId;

    private String authorName;

    private String body;

    private PostStatus status;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;

    protected ForumPost() {
    }

    public ForumPost(String threadId, Long authorId, String authorName, String body) {
        this.threadId = threadId;
        this.authorId = authorId;
        this.authorName = authorName;
        this.body = body;
        this.status = PostStatus.VISIBLE;
    }

    public void update(String body) {
        this.body = body;
    }

    public void changeStatus(PostStatus status) {
        this.status = status;
    }

    public String getId() {
        return id;
    }

    public String getThreadId() {
        return threadId;
    }

    public Long getAuthorId() {
        return authorId;
    }

    public String getAuthorName() {
        return authorName;
    }

    public String getBody() {
        return body;
    }

    public PostStatus getStatus() {
        return status;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
