package com.mecanico.review.domain;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ReviewStatusTest {

    @Test
    void pendingCanBePublishedOrRejected() {
        assertThat(ReviewStatus.PENDING.canTransitionTo(ReviewStatus.PUBLISHED)).isTrue();
        assertThat(ReviewStatus.PENDING.canTransitionTo(ReviewStatus.REJECTED)).isTrue();
        assertThat(ReviewStatus.PENDING.canTransitionTo(ReviewStatus.FLAGGED)).isFalse();
        assertThat(ReviewStatus.PENDING.canTransitionTo(ReviewStatus.REMOVED)).isFalse();
    }

    @Test
    void publishedCanBeFlaggedOrRemoved() {
        assertThat(ReviewStatus.PUBLISHED.canTransitionTo(ReviewStatus.FLAGGED)).isTrue();
        assertThat(ReviewStatus.PUBLISHED.canTransitionTo(ReviewStatus.REMOVED)).isTrue();
        assertThat(ReviewStatus.PUBLISHED.canTransitionTo(ReviewStatus.PENDING)).isFalse();
        assertThat(ReviewStatus.PUBLISHED.canTransitionTo(ReviewStatus.REJECTED)).isFalse();
    }

    @Test
    void flaggedCanBeRestoredOrRemoved() {
        assertThat(ReviewStatus.FLAGGED.canTransitionTo(ReviewStatus.PUBLISHED)).isTrue();
        assertThat(ReviewStatus.FLAGGED.canTransitionTo(ReviewStatus.REMOVED)).isTrue();
        assertThat(ReviewStatus.FLAGGED.canTransitionTo(ReviewStatus.REJECTED)).isFalse();
    }

    @Test
    void removedCanOnlyBeRestored() {
        assertThat(ReviewStatus.REMOVED.canTransitionTo(ReviewStatus.PUBLISHED)).isTrue();
        assertThat(ReviewStatus.REMOVED.canTransitionTo(ReviewStatus.FLAGGED)).isFalse();
        assertThat(ReviewStatus.REMOVED.canTransitionTo(ReviewStatus.REMOVED)).isFalse();
    }

    @Test
    void rejectedIsTerminal() {
        for (ReviewStatus status : ReviewStatus.values()) {
            assertThat(ReviewStatus.REJECTED.canTransitionTo(status)).isFalse();
        }
        assertThat(ReviewStatus.REJECTED.canTransitionTo(null)).isFalse();
    }
}
