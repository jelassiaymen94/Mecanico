package com.mecanico.billing.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Quote (Devis) Entity
 * Represents an automotive assistance cost estimate before work is initiated.
 */
@Entity
@Table(name = "quotes")
public class Quote {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long requestId;

    @Column(nullable = false)
    private Long providerId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private ServiceType serviceType;

    @Column(nullable = false)
    private Double distanceKm;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private Urgency urgency;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal basePrice;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal distancePrice;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal urgencySurcharge;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal estimatedTotal;

    @Column(length = 32)
    private String promoCode;

    @Column(precision = 10, scale = 2)
    private BigDecimal promoDiscount;

    @Column(nullable = false)
    private LocalDateTime validUntil;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    public Quote() {
    }

    public Quote(Long id, Long requestId, Long providerId, ServiceType serviceType, Double distanceKm,
                 Urgency urgency, BigDecimal basePrice, BigDecimal distancePrice, BigDecimal urgencySurcharge,
                 BigDecimal estimatedTotal, String promoCode, BigDecimal promoDiscount,
                 LocalDateTime validUntil, LocalDateTime createdAt) {
        this.id = id;
        this.requestId = requestId;
        this.providerId = providerId;
        this.serviceType = serviceType;
        this.distanceKm = distanceKm;
        this.urgency = urgency;
        this.basePrice = basePrice;
        this.distancePrice = distancePrice;
        this.urgencySurcharge = urgencySurcharge;
        this.estimatedTotal = estimatedTotal;
        this.promoCode = promoCode;
        this.promoDiscount = promoDiscount;
        this.validUntil = validUntil;
        this.createdAt = createdAt;
    }

    @PrePersist
    public void onPrePersist() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        if (this.validUntil == null) {
            this.validUntil = this.createdAt.plusHours(2);
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getRequestId() { return requestId; }
    public void setRequestId(Long requestId) { this.requestId = requestId; }

    public Long getProviderId() { return providerId; }
    public void setProviderId(Long providerId) { this.providerId = providerId; }

    public ServiceType getServiceType() { return serviceType; }
    public void setServiceType(ServiceType serviceType) { this.serviceType = serviceType; }

    public Double getDistanceKm() { return distanceKm; }
    public void setDistanceKm(Double distanceKm) { this.distanceKm = distanceKm; }

    public Urgency getUrgency() { return urgency; }
    public void setUrgency(Urgency urgency) { this.urgency = urgency; }

    public BigDecimal getBasePrice() { return basePrice; }
    public void setBasePrice(BigDecimal basePrice) { this.basePrice = basePrice; }

    public BigDecimal getDistancePrice() { return distancePrice; }
    public void setDistancePrice(BigDecimal distancePrice) { this.distancePrice = distancePrice; }

    public BigDecimal getUrgencySurcharge() { return urgencySurcharge; }
    public void setUrgencySurcharge(BigDecimal urgencySurcharge) { this.urgencySurcharge = urgencySurcharge; }

    public BigDecimal getEstimatedTotal() { return estimatedTotal; }
    public void setEstimatedTotal(BigDecimal estimatedTotal) { this.estimatedTotal = estimatedTotal; }

    public String getPromoCode() { return promoCode; }
    public void setPromoCode(String promoCode) { this.promoCode = promoCode; }

    public BigDecimal getPromoDiscount() { return promoDiscount; }
    public void setPromoDiscount(BigDecimal promoDiscount) { this.promoDiscount = promoDiscount; }

    public LocalDateTime getValidUntil() { return validUntil; }
    public void setValidUntil(LocalDateTime validUntil) { this.validUntil = validUntil; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public static Builder builder() {
        return new Builder();
    }

    public static class Builder {
        private Long id;
        private Long requestId;
        private Long providerId;
        private ServiceType serviceType;
        private Double distanceKm;
        private Urgency urgency;
        private BigDecimal basePrice;
        private BigDecimal distancePrice;
        private BigDecimal urgencySurcharge;
        private BigDecimal estimatedTotal;
        private String promoCode;
        private BigDecimal promoDiscount;
        private LocalDateTime validUntil;
        private LocalDateTime createdAt;

        public Builder id(Long id) { this.id = id; return this; }
        public Builder requestId(Long requestId) { this.requestId = requestId; return this; }
        public Builder providerId(Long providerId) { this.providerId = providerId; return this; }
        public Builder serviceType(ServiceType serviceType) { this.serviceType = serviceType; return this; }
        public Builder distanceKm(Double distanceKm) { this.distanceKm = distanceKm; return this; }
        public Builder urgency(Urgency urgency) { this.urgency = urgency; return this; }
        public Builder basePrice(BigDecimal basePrice) { this.basePrice = basePrice; return this; }
        public Builder distancePrice(BigDecimal distancePrice) { this.distancePrice = distancePrice; return this; }
        public Builder urgencySurcharge(BigDecimal urgencySurcharge) { this.urgencySurcharge = urgencySurcharge; return this; }
        public Builder estimatedTotal(BigDecimal estimatedTotal) { this.estimatedTotal = estimatedTotal; return this; }
        public Builder promoCode(String promoCode) { this.promoCode = promoCode; return this; }
        public Builder promoDiscount(BigDecimal promoDiscount) { this.promoDiscount = promoDiscount; return this; }
        public Builder validUntil(LocalDateTime validUntil) { this.validUntil = validUntil; return this; }
        public Builder createdAt(LocalDateTime createdAt) { this.createdAt = createdAt; return this; }

        public Quote build() {
            return new Quote(id, requestId, providerId, serviceType, distanceKm, urgency,
                    basePrice, distancePrice, urgencySurcharge, estimatedTotal, promoCode, promoDiscount,
                    validUntil, createdAt);
        }
    }
}
