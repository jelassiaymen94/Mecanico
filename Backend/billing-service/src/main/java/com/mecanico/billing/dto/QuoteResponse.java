package com.mecanico.billing.dto;

import com.mecanico.billing.entity.Quote;
import com.mecanico.billing.entity.ServiceType;
import com.mecanico.billing.entity.Urgency;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public class QuoteResponse {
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

    public QuoteResponse() {}

    public QuoteResponse(Long id, Long requestId, Long providerId, ServiceType serviceType, Double distanceKm,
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

    public static QuoteResponse fromEntity(Quote quote) {
        if (quote == null) return null;
        return new QuoteResponse(
                quote.getId(),
                quote.getRequestId(),
                quote.getProviderId(),
                quote.getServiceType(),
                quote.getDistanceKm(),
                quote.getUrgency(),
                quote.getBasePrice(),
                quote.getDistancePrice(),
                quote.getUrgencySurcharge(),
                quote.getEstimatedTotal(),
                quote.getPromoCode(),
                quote.getPromoDiscount() != null ? quote.getPromoDiscount() : BigDecimal.ZERO,
                quote.getValidUntil(),
                quote.getCreatedAt()
        );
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
}
