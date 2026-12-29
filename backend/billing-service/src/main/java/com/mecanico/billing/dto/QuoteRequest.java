package com.mecanico.billing.dto;

import com.mecanico.billing.entity.ServiceType;
import com.mecanico.billing.entity.Urgency;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;

public class QuoteRequest {

    @NotNull(message = "Le requestId est obligatoire")
    private Long requestId;

    @NotNull(message = "Le providerId est obligatoire")
    private Long providerId;

    @NotNull(message = "Le type de service est obligatoire")
    private ServiceType serviceType;

    @NotNull(message = "La distance en km est obligatoire")
    @PositiveOrZero(message = "La distance doit Ãªtre positive ou nulle")
    private Double distanceKm;

    @NotNull(message = "Le niveau d'urgence est obligatoire")
    private Urgency urgency;

    @NotNull(message = "Le prix de base est obligatoire")
    @DecimalMin(value = "0.00", message = "Le prix de base doit Ãªtre positif")
    private BigDecimal basePrice;

    private String promoCode;

    public QuoteRequest() {}

    public QuoteRequest(Long requestId, Long providerId, ServiceType serviceType, Double distanceKm, Urgency urgency, BigDecimal basePrice) {
        this.requestId = requestId;
        this.providerId = providerId;
        this.serviceType = serviceType;
        this.distanceKm = distanceKm;
        this.urgency = urgency;
        this.basePrice = basePrice;
    }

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

    public String getPromoCode() { return promoCode; }
    public void setPromoCode(String promoCode) { this.promoCode = promoCode; }
}
