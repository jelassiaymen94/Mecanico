package com.mecanico.billing.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Invoice (Facture) Entity
 * Tracks financial transactions, customer charges, platform commissions, and provider payouts.
 */
@Entity
@Table(name = "invoices")
public class Invoice {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "request_id", nullable = false, unique = true)
    private Long requestId;

    @Column(name = "provider_id", nullable = false)
    private Long providerId;

    @Column(name = "driver_id", nullable = false)
    private Long driverId;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "quote_id")
    private Quote quote;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal subtotal;

    @Column(nullable = false, precision = 5, scale = 2)
    private BigDecimal commissionRate = BigDecimal.valueOf(0.10);

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal commissionAmount;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal providerPayout;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal total;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private InvoiceStatus status;

    private LocalDateTime paidAt;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    public Invoice() {
    }

    public Invoice(Long id, Long requestId, Long providerId, Long driverId, Quote quote,
                   BigDecimal subtotal, BigDecimal commissionRate, BigDecimal commissionAmount,
                   BigDecimal providerPayout, BigDecimal total, InvoiceStatus status,
                   LocalDateTime paidAt, LocalDateTime createdAt) {
        this.id = id;
        this.requestId = requestId;
        this.providerId = providerId;
        this.driverId = driverId;
        this.quote = quote;
        this.subtotal = subtotal;
        this.commissionRate = commissionRate != null ? commissionRate : BigDecimal.valueOf(0.10);
        this.commissionAmount = commissionAmount;
        this.providerPayout = providerPayout;
        this.total = total;
        this.status = status;
        this.paidAt = paidAt;
        this.createdAt = createdAt;
    }

    @PrePersist
    public void onPrePersist() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        if (this.commissionRate == null) {
            this.commissionRate = BigDecimal.valueOf(0.10);
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getRequestId() { return requestId; }
    public void setRequestId(Long requestId) { this.requestId = requestId; }

    public Long getProviderId() { return providerId; }
    public void setProviderId(Long providerId) { this.providerId = providerId; }

    public Long getDriverId() { return driverId; }
    public void setDriverId(Long driverId) { this.driverId = driverId; }

    public Quote getQuote() { return quote; }
    public void setQuote(Quote quote) { this.quote = quote; }

    public BigDecimal getSubtotal() { return subtotal; }
    public void setSubtotal(BigDecimal subtotal) { this.subtotal = subtotal; }

    public BigDecimal getCommissionRate() { return commissionRate; }
    public void setCommissionRate(BigDecimal commissionRate) { this.commissionRate = commissionRate; }

    public BigDecimal getCommissionAmount() { return commissionAmount; }
    public void setCommissionAmount(BigDecimal commissionAmount) { this.commissionAmount = commissionAmount; }

    public BigDecimal getProviderPayout() { return providerPayout; }
    public void setProviderPayout(BigDecimal providerPayout) { this.providerPayout = providerPayout; }

    public BigDecimal getTotal() { return total; }
    public void setTotal(BigDecimal total) { this.total = total; }

    public InvoiceStatus getStatus() { return status; }
    public void setStatus(InvoiceStatus status) { this.status = status; }

    public LocalDateTime getPaidAt() { return paidAt; }
    public void setPaidAt(LocalDateTime paidAt) { this.paidAt = paidAt; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public static Builder builder() {
        return new Builder();
    }

    public static class Builder {
        private Long id;
        private Long requestId;
        private Long providerId;
        private Long driverId;
        private Quote quote;
        private BigDecimal subtotal;
        private BigDecimal commissionRate = BigDecimal.valueOf(0.10);
        private BigDecimal commissionAmount;
        private BigDecimal providerPayout;
        private BigDecimal total;
        private InvoiceStatus status;
        private LocalDateTime paidAt;
        private LocalDateTime createdAt;

        public Builder id(Long id) { this.id = id; return this; }
        public Builder requestId(Long requestId) { this.requestId = requestId; return this; }
        public Builder providerId(Long providerId) { this.providerId = providerId; return this; }
        public Builder driverId(Long driverId) { this.driverId = driverId; return this; }
        public Builder quote(Quote quote) { this.quote = quote; return this; }
        public Builder subtotal(BigDecimal subtotal) { this.subtotal = subtotal; return this; }
        public Builder commissionRate(BigDecimal commissionRate) { this.commissionRate = commissionRate; return this; }
        public Builder commissionAmount(BigDecimal commissionAmount) { this.commissionAmount = commissionAmount; return this; }
        public Builder providerPayout(BigDecimal providerPayout) { this.providerPayout = providerPayout; return this; }
        public Builder total(BigDecimal total) { this.total = total; return this; }
        public Builder status(InvoiceStatus status) { this.status = status; return this; }
        public Builder paidAt(LocalDateTime paidAt) { this.paidAt = paidAt; return this; }
        public Builder createdAt(LocalDateTime createdAt) { this.createdAt = createdAt; return this; }

        public Invoice build() {
            return new Invoice(id, requestId, providerId, driverId, quote, subtotal, commissionRate,
                    commissionAmount, providerPayout, total, status, paidAt, createdAt);
        }
    }
}
