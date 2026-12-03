package com.mecanico.billing.dto;

import java.math.BigDecimal;

public class BillingStatsResponse {
    private long totalInvoices;
    private long pendingCount;
    private long paidCount;
    private long refundedCount;
    private long cancelledCount;
    private BigDecimal totalGrossVolume;
    private BigDecimal totalPlatformCommission;
    private BigDecimal totalProviderPayout;

    public BillingStatsResponse() {}

    public BillingStatsResponse(long totalInvoices, long pendingCount, long paidCount,
                                long refundedCount, long cancelledCount,
                                BigDecimal totalGrossVolume, BigDecimal totalPlatformCommission,
                                BigDecimal totalProviderPayout) {
        this.totalInvoices = totalInvoices;
        this.pendingCount = pendingCount;
        this.paidCount = paidCount;
        this.refundedCount = refundedCount;
        this.cancelledCount = cancelledCount;
        this.totalGrossVolume = totalGrossVolume;
        this.totalPlatformCommission = totalPlatformCommission;
        this.totalProviderPayout = totalProviderPayout;
    }

    public long getTotalInvoices() { return totalInvoices; }
    public void setTotalInvoices(long totalInvoices) { this.totalInvoices = totalInvoices; }

    public long getPendingCount() { return pendingCount; }
    public void setPendingCount(long pendingCount) { this.pendingCount = pendingCount; }

    public long getPaidCount() { return paidCount; }
    public void setPaidCount(long paidCount) { this.paidCount = paidCount; }

    public long getRefundedCount() { return refundedCount; }
    public void setRefundedCount(long refundedCount) { this.refundedCount = refundedCount; }

    public long getCancelledCount() { return cancelledCount; }
    public void setCancelledCount(long cancelledCount) { this.cancelledCount = cancelledCount; }

    public BigDecimal getTotalGrossVolume() { return totalGrossVolume; }
    public void setTotalGrossVolume(BigDecimal totalGrossVolume) { this.totalGrossVolume = totalGrossVolume; }

    public BigDecimal getTotalPlatformCommission() { return totalPlatformCommission; }
    public void setTotalPlatformCommission(BigDecimal totalPlatformCommission) { this.totalPlatformCommission = totalPlatformCommission; }

    public BigDecimal getTotalProviderPayout() { return totalProviderPayout; }
    public void setTotalProviderPayout(BigDecimal totalProviderPayout) { this.totalProviderPayout = totalProviderPayout; }
}
