package com.mecanico.review.forum.domain;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ForumStatusTest {

    @Test
    void openThreadCanBeLockedHiddenOrDeleted() {
        assertThat(ThreadStatus.OPEN.canTransitionTo(ThreadStatus.LOCKED)).isTrue();
        assertThat(ThreadStatus.OPEN.canTransitionTo(ThreadStatus.HIDDEN)).isTrue();
        assertThat(ThreadStatus.OPEN.canTransitionTo(ThreadStatus.DELETED)).isTrue();
        assertThat(ThreadStatus.OPEN.canTransitionTo(ThreadStatus.OPEN)).isFalse();
        assertThat(ThreadStatus.OPEN.canTransitionTo(null)).isFalse();
    }

    @Test
    void lockedThreadCanBeReopened() {
        assertThat(ThreadStatus.LOCKED.canTransitionTo(ThreadStatus.OPEN)).isTrue();
        assertThat(ThreadStatus.LOCKED.canTransitionTo(ThreadStatus.HIDDEN)).isTrue();
        assertThat(ThreadStatus.LOCKED.canTransitionTo(ThreadStatus.DELETED)).isTrue();
        assertThat(ThreadStatus.LOCKED.canReceivePosts()).isFalse();
    }

    @Test
    void hiddenThreadCanBeRestored() {
        assertThat(ThreadStatus.HIDDEN.canTransitionTo(ThreadStatus.OPEN)).isTrue();
        assertThat(ThreadStatus.HIDDEN.canTransitionTo(ThreadStatus.LOCKED)).isTrue();
        assertThat(ThreadStatus.HIDDEN.isVisible()).isFalse();
    }

    @Test
    void deletedThreadIsTerminal() {
        for (ThreadStatus status : ThreadStatus.values()) {
            assertThat(ThreadStatus.DELETED.canTransitionTo(status)).isFalse();
        }
    }

    @Test
    void postLifecycleMirrorsModeration() {
        assertThat(PostStatus.VISIBLE.canTransitionTo(PostStatus.HIDDEN)).isTrue();
        assertThat(PostStatus.VISIBLE.canTransitionTo(PostStatus.DELETED)).isTrue();
        assertThat(PostStatus.HIDDEN.canTransitionTo(PostStatus.VISIBLE)).isTrue();
        assertThat(PostStatus.HIDDEN.canTransitionTo(PostStatus.DELETED)).isTrue();
        assertThat(PostStatus.DELETED.canTransitionTo(PostStatus.VISIBLE)).isFalse();
        assertThat(PostStatus.DELETED.canTransitionTo(PostStatus.DELETED)).isFalse();
    }
}
