package com.mecanico.review.forum.domain;

/**
 * Lifecycle of a forum thread.
 * OPEN -> LOCKED | HIDDEN | DELETED
 * LOCKED -> OPEN | HIDDEN | DELETED
 * HIDDEN -> OPEN | LOCKED | DELETED
 * DELETED is terminal.
 */
public enum ThreadStatus {
    OPEN,
    LOCKED,
    HIDDEN,
    DELETED;

    public boolean isVisible() {
        return this == OPEN || this == LOCKED;
    }

    public boolean canReceivePosts() {
        return this == OPEN;
    }

    public boolean canTransitionTo(ThreadStatus next) {
        if (next == null) {
            return false;
        }
        return switch (this) {
            case OPEN -> next == LOCKED || next == HIDDEN || next == DELETED;
            case LOCKED -> next == OPEN || next == HIDDEN || next == DELETED;
            case HIDDEN -> next == OPEN || next == LOCKED || next == DELETED;
            case DELETED -> false;
        };
    }
}
