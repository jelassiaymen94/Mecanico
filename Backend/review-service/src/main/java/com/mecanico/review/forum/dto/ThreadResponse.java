package com.mecanico.review.forum.dto;

import com.mecanico.review.forum.domain.ForumThread;
import com.mecanico.review.forum.domain.ThreadStatus;

import java.time.Instant;

public record ThreadResponse(
        String id,
        String categoryId,
        String categoryName,
        Long authorId,
        String authorName,
        String title,
        String body,
        ThreadStatus status,
        int replyCount,
        Instant lastActivityAt,
        Instant createdAt,
        Instant updatedAt
) {
    public static ThreadResponse from(ForumThread thread, String categoryName) {
        return new ThreadResponse(
                thread.getId(),
                thread.getCategoryId(),
                categoryName,
                thread.getAuthorId(),
                thread.getAuthorName(),
                thread.getTitle(),
                thread.getBody(),
                thread.getStatus(),
                thread.getReplyCount(),
                thread.getLastActivityAt(),
                thread.getCreatedAt(),
                thread.getUpdatedAt()
        );
    }
}
