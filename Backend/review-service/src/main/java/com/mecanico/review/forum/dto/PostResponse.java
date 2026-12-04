package com.mecanico.review.forum.dto;

import com.mecanico.review.forum.domain.ForumPost;
import com.mecanico.review.forum.domain.PostStatus;

import java.time.Instant;

public record PostResponse(
        String id,
        String threadId,
        Long authorId,
        String authorName,
        String body,
        PostStatus status,
        Instant createdAt,
        Instant updatedAt
) {
    public static PostResponse from(ForumPost post) {
        return new PostResponse(
                post.getId(),
                post.getThreadId(),
                post.getAuthorId(),
                post.getAuthorName(),
                post.getBody(),
                post.getStatus(),
                post.getCreatedAt(),
                post.getUpdatedAt()
        );
    }
}
