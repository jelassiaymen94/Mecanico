package com.mecanico.billing.exception;

/**
 * Thrown when an invoice state transition is forbidden by business rules.
 * Mapped to HTTP 409 Conflict.
 */
public class InvalidStatusTransitionException extends RuntimeException {
    public InvalidStatusTransitionException(String message) {
        super(message);
    }
}
