package com.mecanico.billing.service;

import com.mecanico.billing.dto.*;
import com.mecanico.billing.entity.InvoiceStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.util.List;

public interface BillingService {

    // Quotes
    QuoteResponse calculateQuote(QuoteRequest request);
    List<QuoteResponse> getAllQuotes();
    QuoteResponse getQuoteById(Long id);

    // Invoices
    InvoiceResponse generateInvoice(InvoiceRequest request);
    List<InvoiceResponse> getAllInvoices();
    Page<InvoiceResponse> searchInvoices(String keyword, InvoiceStatus status, BigDecimal minTotal,
                                         BigDecimal maxTotal, Long driverId, Pageable pageable);
    InvoiceResponse getInvoiceById(Long id);
    List<InvoiceResponse> getClientInvoices(Long clientId);

    // State Machine Transitions
    InvoiceResponse markAsPaid(Long id);
    InvoiceResponse markAsPaid(Long id, Integer redeemPoints);
    InvoiceResponse refundInvoice(Long id);
    InvoiceResponse cancelInvoice(Long id);

    // Provider Financials & Platform Stats
    ProviderRevenueResponse getProviderRevenue(Long providerId);
    byte[] exportProviderRevenueCsv(Long providerId);
    BillingStatsResponse getBillingStats();

    // Subscriptions
    SubscriptionResponse createSubscription(SubscriptionRequest request);
    SubscriptionResponse getActiveSubscription(Long userId);
    SubscriptionResponse getSubscriptionById(Long id);
    List<SubscriptionResponse> processExpiredSubscriptions();
}
