package com.mecanico.billing.dto;

import java.math.BigDecimal;
import java.util.List;

public class ProviderRevenueResponse {
    private Long providerId;
    private BigDecimal grossVolume;
    private BigDecimal totalCommissions;
    private BigDecimal netPayout;
    private Long paidInvoicesCount;
    private List<InvoiceResponse> paidInvoices;

    public ProviderRevenueResponse() {}

    public ProviderRevenueResponse(Long providerId, BigDecimal grossVolume, BigDecimal totalCommissions,
                                   BigDecimal netPayout, Long paidInvoicesCount, List<InvoiceResponse> paidInvoices) {
        this.providerId = providerId;
        this.grossVolume = grossVolume;
        this.totalCommissions = totalCommissions;
        this.netPayout = netPayout;
        this.paidInvoicesCount = paidInvoicesCount;
        this.paidInvoices = paidInvoices;
    }

    public static Builder builder() {
        return new Builder();
    }

    public static class Builder {
        private Long providerId;
        private BigDecimal grossVolume;
        private BigDecimal totalCommissions;
        private BigDecimal netPayout;
        private Long paidInvoicesCount;
        private List<InvoiceResponse> paidInvoices;

        public Builder providerId(Long providerId) { this.providerId = providerId; return this; }
        public Builder grossVolume(BigDecimal grossVolume) { this.grossVolume = grossVolume; return this; }
        public Builder totalCommissions(BigDecimal totalCommissions) { this.totalCommissions = totalCommissions; return this; }
        public Builder netPayout(BigDecimal netPayout) { this.netPayout = netPayout; return this; }
        public Builder paidInvoicesCount(Long paidInvoicesCount) { this.paidInvoicesCount = paidInvoicesCount; return this; }
        public Builder paidInvoices(List<InvoiceResponse> paidInvoices) { this.paidInvoices = paidInvoices; return this; }

        public ProviderRevenueResponse build() {
            return new ProviderRevenueResponse(providerId, grossVolume, totalCommissions, netPayout, paidInvoicesCount, paidInvoices);
        }
    }

    public Long getProviderId() { return providerId; }
    public void setProviderId(Long providerId) { this.providerId = providerId; }

    public BigDecimal getGrossVolume() { return grossVolume; }
    public void setGrossVolume(BigDecimal grossVolume) { this.grossVolume = grossVolume; }

    public BigDecimal getTotalCommissions() { return totalCommissions; }
    public void setTotalCommissions(BigDecimal totalCommissions) { this.totalCommissions = totalCommissions; }

    public BigDecimal getNetPayout() { return netPayout; }
    public void setNetPayout(BigDecimal netPayout) { this.netPayout = netPayout; }

    public Long getPaidInvoicesCount() { return paidInvoicesCount; }
    public void setPaidInvoicesCount(Long paidInvoicesCount) { this.paidInvoicesCount = paidInvoicesCount; }

    public List<InvoiceResponse> getPaidInvoices() { return paidInvoices; }
    public void setPaidInvoices(List<InvoiceResponse> paidInvoices) { this.paidInvoices = paidInvoices; }
}
