package com.mecanico.billing.model;

/**
 * Lifecycle states of an invoice in MECANICO
 */
public enum InvoiceStatus {
    DRAFT,
    PENDING,
    ISSUED,
    PAID,
    CANCELLED,
    REFUNDED
}
