package com.autoplatform.requestservice.entity;

public enum RequestStatus {
    CREATED,
    MATCHING,
    ASSIGNED,
    IN_PROGRESS,
    COMPLETED,
    CANCELLED;

    public boolean canTransitionTo(RequestStatus target) {
        if (target == null) {
            return false;
        }

        return switch (this) {
            case CREATED -> target == MATCHING || target == ASSIGNED || target == CANCELLED;
            case MATCHING -> target == ASSIGNED || target == CANCELLED;
            case ASSIGNED -> target == IN_PROGRESS || target == CANCELLED;
            case IN_PROGRESS -> target == COMPLETED;
            case COMPLETED, CANCELLED -> false;
        };
    }
}
