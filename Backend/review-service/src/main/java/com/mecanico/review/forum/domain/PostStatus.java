package com.mecanico.review.forum.domain;

/**
 * Lifecycle of a forum post.
 * VISIBLE -> HIDDEN | DELETED
 * HIDDEN -> VISIBLE | DELETED
 * DELETED is terminal.
 */
public enum PostStatus {
    VISIBLE,
    HIDDEN,
    DELETED;

    public boolean isVisible() {
        return this == VISIBLE;
    }

    public boolean canTransitionTo(PostStatus next) {
        if (next == null) {
            return false;
        }
        return switch (this) {
            case VISIBLE -> next == HIDDEN || next == DELETED;
            case HIDDEN -> next == VISIBLE || next == DELETED;
            case DELETED -> false;
        };
    }
}
