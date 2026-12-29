package com.mecanico.provider.dto;

import com.mecanico.provider.enums.ServiceType;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public class ServiceOfferingRequest {

    private Long id;

    @NotNull(message = "Le type de prestation est obligatoire")
    private ServiceType serviceType;

    @jakarta.validation.constraints.PositiveOrZero
    private BigDecimal basePrice;
    @jakarta.validation.constraints.PositiveOrZero
    private BigDecimal pricePerKm;
    @jakarta.validation.constraints.Positive
    private Integer estimatedDuration;
    private Boolean active;

    public ServiceOfferingRequest() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public ServiceType getServiceType() {
        return serviceType;
    }

    public void setServiceType(ServiceType serviceType) {
        this.serviceType = serviceType;
    }

    public BigDecimal getBasePrice() {
        return basePrice;
    }

    public void setBasePrice(BigDecimal basePrice) {
        this.basePrice = basePrice;
    }

    public BigDecimal getPricePerKm() {
        return pricePerKm;
    }

    public void setPricePerKm(BigDecimal pricePerKm) {
        this.pricePerKm = pricePerKm;
    }

    public Integer getEstimatedDuration() {
        return estimatedDuration;
    }

    public void setEstimatedDuration(Integer estimatedDuration) {
        this.estimatedDuration = estimatedDuration;
    }

    public Boolean getActive() {
        return active;
    }

    public void setActive(Boolean active) {
        this.active = active;
    }
}
