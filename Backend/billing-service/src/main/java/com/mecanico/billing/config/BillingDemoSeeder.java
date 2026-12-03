package com.mecanico.billing.config;

import com.mecanico.billing.dto.InvoiceRequest;
import com.mecanico.billing.dto.InvoiceResponse;
import com.mecanico.billing.dto.QuoteRequest;
import com.mecanico.billing.dto.QuoteResponse;
import com.mecanico.billing.dto.SubscriptionRequest;
import com.mecanico.billing.entity.*;
import com.mecanico.billing.repository.InvoiceRepository;
import com.mecanico.billing.repository.QuoteRepository;
import com.mecanico.billing.repository.SubscriptionRepository;
import com.mecanico.billing.service.BillingService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;

/**
 * Seeds initial Tunisian automotive data for demonstration & testing.
 * Driver 1: Ahmed Ben Ali (GOLD subscriber)
 * Driver 2: Sami Ben Ali (FREE / Standard)
 * Providers: Garage Express Tunis â€” Charguia 2 (101), SOS DÃ©pannage Ariana (102)
 */
@Component
public class BillingDemoSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(BillingDemoSeeder.class);

    private final BillingService billingService;
    private final QuoteRepository quoteRepository;
    private final InvoiceRepository invoiceRepository;
    private final SubscriptionRepository subscriptionRepository;

    public BillingDemoSeeder(BillingService billingService,
                           QuoteRepository quoteRepository,
                           InvoiceRepository invoiceRepository,
                           SubscriptionRepository subscriptionRepository) {
        this.billingService = billingService;
        this.quoteRepository = quoteRepository;
        this.invoiceRepository = invoiceRepository;
        this.subscriptionRepository = subscriptionRepository;
    }

    @Override
    public void run(String... args) {
        if (subscriptionRepository.count() > 0) {
            log.info("Sample billing data already initialized.");
            return;
        }

        log.info("Seeding realistic Tunisian automotive sample data for MECANICO MS6...");

        // 1. Seed Subscriptions via BillingService
        SubscriptionRequest subDriver1 = new SubscriptionRequest();
        subDriver1.setUserId(1L);
        subDriver1.setUserType(UserType.CLIENT);
        subDriver1.setPlan(PlanType.GOLD);
        subDriver1.setAutoRenew(true);
        billingService.createSubscription(subDriver1);

        SubscriptionRequest subDriver2 = new SubscriptionRequest();
        subDriver2.setUserId(2L);
        subDriver2.setUserType(UserType.CLIENT);
        subDriver2.setPlan(PlanType.FREE);
        subDriver2.setAutoRenew(false);
        billingService.createSubscription(subDriver2);

        // 2. Seed Quotes via BillingService.calculateQuote(...)
        // Quote 1: Remorquage Lac 2 -> Charguia 2 (Base 70 + 18*2.50=45 + HIGH 30 = 145.00 TND)
        QuoteResponse q1 = billingService.calculateQuote(
                new QuoteRequest(101L, 101L, ServiceType.TOW, 18.0, Urgency.HIGH, BigDecimal.valueOf(70.00))
        );

        // Quote 2: DÃ©pannage Batterie Centre Urbain Nord (Base 50 + 30*2.50=75 + HIGH 30 = 155.00 TND)
        QuoteResponse q2 = billingService.calculateQuote(
                new QuoteRequest(102L, 101L, ServiceType.MECHANIC, 30.0, Urgency.HIGH, BigDecimal.valueOf(50.00))
        );

        // Quote 3: Livraison Carburant Autoroute A1 Mornag (Base 25 + 10*2.50=25 + LOW 0 = 50.00 TND)
        QuoteResponse q3 = billingService.calculateQuote(
                new QuoteRequest(103L, 101L, ServiceType.FUEL, 10.0, Urgency.LOW, BigDecimal.valueOf(25.00))
        );

        // Quote 4: Recharge Mobile VE La Marsa (Base 40 + 14*2.50=35 + MEDIUM 15 = 90.00 TND)
        QuoteResponse q4 = billingService.calculateQuote(
                new QuoteRequest(104L, 102L, ServiceType.EV_CHARGING, 14.0, Urgency.MEDIUM, BigDecimal.valueOf(40.00))
        );

        // 3. Seed Invoices via BillingService.generateInvoice(...) for exact discount & commission math
        // Driver 1 (Ahmed Ben Ali - GOLD 15%): Invoice 1 (PAID)
        InvoiceResponse inv1 = billingService.generateInvoice(
                new InvoiceRequest(101L, 101L, 1L, q1.getId(), q1.getEstimatedTotal(), null)
        );
        billingService.markAsPaid(inv1.getId());

        // Driver 1 (Ahmed Ben Ali - GOLD 15%): Invoice 2 (PENDING, 155.00 - 23.25 = 131.75 TND)
        billingService.generateInvoice(
                new InvoiceRequest(102L, 101L, 1L, q2.getId(), q2.getEstimatedTotal(), null)
        );

        // Driver 2 (Sami Ben Ali - FREE 0%): Invoice 3 (PAID)
        InvoiceResponse inv3 = billingService.generateInvoice(
                new InvoiceRequest(103L, 101L, 2L, q3.getId(), q3.getEstimatedTotal(), null)
        );
        billingService.markAsPaid(inv3.getId());

        // Driver 2 (Sami Ben Ali - FREE 0%): Invoice 4 (REFUNDED)
        InvoiceResponse inv4 = billingService.generateInvoice(
                new InvoiceRequest(104L, 102L, 2L, q4.getId(), q4.getEstimatedTotal(), null)
        );
        billingService.markAsPaid(inv4.getId());
        billingService.refundInvoice(inv4.getId());

        log.info("MECANICO MS6 sample data initialized successfully! ({} quotes, {} invoices, {} subscriptions)",
                quoteRepository.count(), invoiceRepository.count(), subscriptionRepository.count());
    }
}
