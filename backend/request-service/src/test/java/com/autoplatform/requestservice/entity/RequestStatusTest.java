package com.autoplatform.requestservice.entity;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class RequestStatusTest {

    @Test
    void allowsOnlyDefinedTransitions() {
        assertTrue(RequestStatus.CREATED.canTransitionTo(RequestStatus.MATCHING));
        assertTrue(RequestStatus.CREATED.canTransitionTo(RequestStatus.ASSIGNED));
        assertTrue(RequestStatus.CREATED.canTransitionTo(RequestStatus.CANCELLED));
        assertTrue(RequestStatus.ASSIGNED.canTransitionTo(RequestStatus.IN_PROGRESS));
        assertTrue(RequestStatus.IN_PROGRESS.canTransitionTo(RequestStatus.COMPLETED));

        assertFalse(RequestStatus.MATCHING.canTransitionTo(RequestStatus.IN_PROGRESS));
        assertFalse(RequestStatus.IN_PROGRESS.canTransitionTo(RequestStatus.CANCELLED));
        assertFalse(RequestStatus.COMPLETED.canTransitionTo(RequestStatus.CANCELLED));
        assertFalse(RequestStatus.CANCELLED.canTransitionTo(RequestStatus.CREATED));
        assertFalse(RequestStatus.CREATED.canTransitionTo(null));
    }
}
