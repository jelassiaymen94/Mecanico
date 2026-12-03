package com.mecanico.billing.dto;

import com.mecanico.billing.entity.Invoice;
import com.mecanico.billing.entity.InvoiceStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public class InvoiceResponse {
    private Long id;
    private Long requestId;
    private Long providerId;
    private Long driverId;
    private QuoteResponse quote;
    private BigDecimal subtotal;
    private BigDecimal discountAmount;
    private Integer discountPercent;
    private BigDecimal commissionRate;
    private BigDecimal commissionAmount;
    private BigDecimal providerPayout;
    private BigDecimal total;
    private InvoiceStatus status;
    private LocalDateTime paidAt;
    private LocalDateTime createdAt;

    public InvoiceResponse() {}

    public InvoiceResponse(Long id, Long requestId, Long providerId, Long driverId, QuoteResponse quote,
                           BigDecimal subtotal, BigDecimal discountAmount, Integer discountPercent,
                           BigDecimal commissionRate, BigDecimal commissionAmount, BigDecimal providerPayout,
                           BigDecimal total, InvoiceStatus status, LocalDateTime paidAt, LocalDateTime createdAt) {
        this.id = id;
        this.requestId = requestId;
        this.providerId = providerId;
        this.driverId = driverId;
        this.quote = quote;
        this.subtotal = subtotal;
        this.discountAmount = discountAmount;
        this.discountPercent = discountPercent;
        this.commissionRate = commissionRate;
        this.commissionAmount = commissionAmount;
        this.providerPayout = providerPayout;
        this.total = total;
        this.status = status;
        this.paidAt = paidAt;
        this.createdAt = createdAt;
    }

    public static InvoiceResponse fromEntity(Invoice invoice) {
        if (invoice == null) return null;

        BigDecimal subtotal = invoice.getSubtotal();
        BigDecimal total = invoice.getTotal();
        BigDecimal discount = BigDecimal.ZERO;
        int discountPercent = 0;
        if (subtotal != null && total != null && subtotal.compareTo(total) > 0) {
            discount = subtotal.subtract(total);
            if (subtotal.compareTo(BigDecimal.ZERO) > 0) {
                discountPercent = (int) Math.round(discount.doubleValue() / subtotal.doubleValue() * 100);
            }
        }

        return new InvoiceResponse(
                invoice.getId(),
                invoice.getRequestId(),
                invoice.getProviderId(),
                invoice.getDriverId(),
                QuoteResponse.fromEntity(invoice.getQuote()),
                subtotal,
                discount,
                discountPercent,
                invoice.getCommissionRate(),
                invoice.getCommissionAmount(),
                invoice.getProviderPayout(),
                total,
                invoice.getStatus(),
                invoice.getPaidAt(),
                invoice.getCreatedAt()
        );
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getRequestId() { return requestId; }
    public void setRequestId(Long requestId) { this.requestId = requestId; }

    public Long getProviderId() { return providerId; }
    public void setProviderId(Long providerId) { this.providerId = providerId; }

    public Long getDriverId() { return driverId; }
    public void setDriverId(Long driverId) { this.driverId = driverId; }

    public QuoteResponse getQuote() { return quote; }
    public void setQuote(QuoteResponse quote) { this.quote = quote; }

    public BigDecimal getSubtotal() { return subtotal; }
    public void setSubtotal(BigDecimal subtotal) { this.subtotal = subtotal; }

    public BigDecimal getDiscountAmount() { return discountAmount; }
    public void setDiscountAmount(BigDecimal discountAmount) { this.discountAmount = discountAmount; }

    public Integer getDiscountPercent() { return discountPercent; }
    public void setDiscountPercent(Integer discountPercent) { this.discountPercent = discountPercent; }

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
}
