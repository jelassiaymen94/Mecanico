package com.mecanico.billing.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public class InvoiceRequest {

    @NotNull(message = "Le requestId est obligatoire")
    private Long requestId;

    @NotNull(message = "Le providerId est obligatoire")
    private Long providerId;

    @NotNull(message = "Le driverId est obligatoire")
    private Long driverId;

    private Long quoteId;

    @DecimalMin(value = "0.00", message = "Le sous-total doit être positif")
    private BigDecimal subtotal;

    private BigDecimal commissionRate;

    private Integer redeemPoints;

    public InvoiceRequest() {}

    public InvoiceRequest(Long requestId, Long providerId, Long driverId, Long quoteId, BigDecimal subtotal, BigDecimal commissionRate) {
        this(requestId, providerId, driverId, quoteId, subtotal, commissionRate, null);
    }

    public InvoiceRequest(Long requestId, Long providerId, Long driverId, Long quoteId, BigDecimal subtotal, BigDecimal commissionRate, Integer redeemPoints) {
        this.requestId = requestId;
        this.providerId = providerId;
        this.driverId = driverId;
        this.quoteId = quoteId;
        this.subtotal = subtotal;
        this.commissionRate = commissionRate;
        this.redeemPoints = redeemPoints;
    }

    public Long getRequestId() { return requestId; }
    public void setRequestId(Long requestId) { this.requestId = requestId; }

    public Long getProviderId() { return providerId; }
    public void setProviderId(Long providerId) { this.providerId = providerId; }

    public Long getDriverId() { return driverId; }
    public void setDriverId(Long driverId) { this.driverId = driverId; }

    public Long getQuoteId() { return quoteId; }
    public void setQuoteId(Long quoteId) { this.quoteId = quoteId; }

    public BigDecimal getSubtotal() { return subtotal; }
    public void setSubtotal(BigDecimal subtotal) { this.subtotal = subtotal; }

    public BigDecimal getCommissionRate() { return commissionRate; }
    public void setCommissionRate(BigDecimal commissionRate) { this.commissionRate = commissionRate; }

    public Integer getRedeemPoints() { return redeemPoints; }
    public void setRedeemPoints(Integer redeemPoints) { this.redeemPoints = redeemPoints; }
}
