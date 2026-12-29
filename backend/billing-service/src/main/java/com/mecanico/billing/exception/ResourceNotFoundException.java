package com.mecanico.billing.exception;

/**
 * Thrown when an entity (Quote, Invoice, Subscription) cannot be located.
 * Mapped to HTTP 404 Not Found.
 */
public class ResourceNotFoundException extends RuntimeException {
    public ResourceNotFoundException(String message) {
        super(message);
    }
}
