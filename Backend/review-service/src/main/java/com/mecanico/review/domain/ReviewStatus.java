package com.mecanico.review.domain;

public enum ReviewStatus {
    PENDING,
    PUBLISHED,
    FLAGGED,
    REMOVED,
    REJECTED;

    /**
     * Allowed lifecycle transitions (slide 27):
     * PENDING -> PUBLISHED | REJECTED
     * PUBLISHED -> FLAGGED | REMOVED
     * FLAGGED -> PUBLISHED | REMOVED
     * REMOVED -> PUBLISHED (restore)
     * Any other transition is a 409 Conflict.
     */
    public boolean canTransitionTo(ReviewStatus next) {
        if (next == null) {
            return false;
        }
        return switch (this) {
            case PENDING -> next == PUBLISHED || next == REJECTED;
            case PUBLISHED -> next == FLAGGED || next == REMOVED;
            case FLAGGED -> next == PUBLISHED || next == REMOVED;
            case REMOVED -> next == PUBLISHED;
            case REJECTED -> false;
        };
    }
}
