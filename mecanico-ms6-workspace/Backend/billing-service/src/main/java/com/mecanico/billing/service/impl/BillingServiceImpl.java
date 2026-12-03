package com.mecanico.billing.service.impl;

import com.mecanico.billing.dto.*;
import com.mecanico.billing.exception.InvalidStatusTransitionException;
import com.mecanico.billing.exception.ResourceNotFoundException;
import com.mecanico.billing.entity.*;
import com.mecanico.billing.repository.InvoiceRepository;
import com.mecanico.billing.repository.QuoteRepository;
import com.mecanico.billing.repository.SubscriptionRepository;
import com.mecanico.billing.service.BillingService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.persistence.criteria.Predicate;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@Transactional
public class BillingServiceImpl implements BillingService {

    private static final Logger log = LoggerFactory.getLogger(BillingServiceImpl.class);

    private final QuoteRepository quoteRepository;
    private final InvoiceRepository invoiceRepository;
    private final SubscriptionRepository subscriptionRepository;

    private static final BigDecimal DISTANCE_RATE_PER_KM = BigDecimal.valueOf(2.50);
    private static final BigDecimal DEFAULT_COMMISSION_RATE = BigDecimal.valueOf(0.10);

    public BillingServiceImpl(QuoteRepository quoteRepository,
                              InvoiceRepository invoiceRepository,
                              SubscriptionRepository subscriptionRepository) {
        this.quoteRepository = quoteRepository;
        this.invoiceRepository = invoiceRepository;
        this.subscriptionRepository = subscriptionRepository;
    }

    @Override
    public QuoteResponse calculateQuote(QuoteRequest request) {
        log.info("Calculating quote for service: {}, distance: {} km, urgency: {}",
                request.getServiceType(), request.getDistanceKm(), request.getUrgency());

        // 1. Calculate distancePrice = distanceKm * 2.50
        BigDecimal distanceKmBD = BigDecimal.valueOf(request.getDistanceKm());
        BigDecimal distancePrice = distanceKmBD.multiply(DISTANCE_RATE_PER_KM).setScale(2, RoundingMode.HALF_UP);

        // 2. Add urgencySurcharge: LOW=0, MEDIUM=15, HIGH=30
        BigDecimal urgencySurcharge = switch (request.getUrgency()) {
            case LOW -> BigDecimal.valueOf(0.00).setScale(2, RoundingMode.HALF_UP);
            case MEDIUM -> BigDecimal.valueOf(15.00).setScale(2, RoundingMode.HALF_UP);
            case HIGH -> BigDecimal.valueOf(30.00).setScale(2, RoundingMode.HALF_UP);
        };

        // 3. Calculate estimatedTotal = basePrice + distancePrice + urgencySurcharge
        BigDecimal basePrice = request.getBasePrice().setScale(2, RoundingMode.HALF_UP);
        BigDecimal grossTotal = basePrice.add(distancePrice).add(urgencySurcharge).setScale(2, RoundingMode.HALF_UP);

        // 4. Optional Promo Code handling (MECANICO10 = 10%, VIP20 = 20%)
        String normalizedPromo = null;
        BigDecimal promoDiscount = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        if (request.getPromoCode() != null && !request.getPromoCode().isBlank()) {
            normalizedPromo = request.getPromoCode().trim().toUpperCase();
            BigDecimal promoRate = switch (normalizedPromo) {
                case "MECANICO10" -> BigDecimal.valueOf(0.10);
                case "VIP20" -> BigDecimal.valueOf(0.20);
                default -> throw new IllegalArgumentException(
                        "Code promo invalide : '" + request.getPromoCode().trim() + "'. Codes acceptÃ©s : MECANICO10, VIP20."
                );
            };
            promoDiscount = grossTotal.multiply(promoRate).setScale(2, RoundingMode.HALF_UP);
        }
        BigDecimal estimatedTotal = grossTotal.subtract(promoDiscount).setScale(2, RoundingMode.HALF_UP);

        LocalDateTime now = LocalDateTime.now();
        Quote quote = Quote.builder()
                .requestId(request.getRequestId())
                .providerId(request.getProviderId())
                .serviceType(request.getServiceType())
                .distanceKm(request.getDistanceKm())
                .urgency(request.getUrgency())
                .basePrice(basePrice)
                .distancePrice(distancePrice)
                .urgencySurcharge(urgencySurcharge)
                .estimatedTotal(estimatedTotal)
                .promoCode(normalizedPromo)
                .promoDiscount(promoDiscount)
                .validUntil(now.plusHours(2))
                .createdAt(now)
                .build();

        Quote saved = quoteRepository.save(quote);
        log.info("Quote generated successfully with ID: {}, Total: {} TND", saved.getId(), saved.getEstimatedTotal());
        return QuoteResponse.fromEntity(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public List<QuoteResponse> getAllQuotes() {
        return quoteRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(QuoteResponse::fromEntity)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public QuoteResponse getQuoteById(Long id) {
        return quoteRepository.findById(id)
                .map(QuoteResponse::fromEntity)
                .orElseThrow(() -> new ResourceNotFoundException("Devis introuvable avec l'ID: " + id));
    }

    @Override
    public InvoiceResponse generateInvoice(InvoiceRequest request) {
        log.info("Generating invoice for request ID: {}, driver ID: {}, provider ID: {}",
                request.getRequestId(), request.getDriverId(), request.getProviderId());

        // Check if invoice for this requestId already exists
        Optional<Invoice> existing = invoiceRepository.findByRequestId(request.getRequestId());
        if (existing.isPresent()) {
            throw new InvalidStatusTransitionException("Une facture existe dÃ©jÃ  pour la demande NÂ° " + request.getRequestId());
        }

        // Optional Quote resolution
        Quote quote = null;
        BigDecimal subtotal = request.getSubtotal();

        if (request.getQuoteId() != null) {
            quote = quoteRepository.findById(request.getQuoteId()).orElse(null);
            if (subtotal == null && quote != null) {
                subtotal = quote.getEstimatedTotal();
            }
        }

        if (subtotal == null) {
            throw new IllegalArgumentException("Le sous-total est requis lorsque aucun devis valide n'est rattachÃ©.");
        }
        subtotal = subtotal.setScale(2, RoundingMode.HALF_UP);

        // Check subscription discount for driver
        BigDecimal discountRate = BigDecimal.ZERO;
        Optional<Subscription> activeSub = subscriptionRepository
                .findFirstByUserIdAndUserTypeAndStatus(request.getDriverId(), UserType.CLIENT, SubscriptionStatus.ACTIVE);

        if (activeSub.isPresent()) {
            PlanType plan = activeSub.get().getPlan();
            if (plan == PlanType.GOLD) {
                discountRate = BigDecimal.valueOf(0.15); // 15% discount
            } else if (plan == PlanType.SILVER) {
                discountRate = BigDecimal.valueOf(0.05); // 5% discount
            }
        }

        BigDecimal discountAmount = subtotal.multiply(discountRate).setScale(2, RoundingMode.HALF_UP);
        BigDecimal total = subtotal.subtract(discountAmount).setScale(2, RoundingMode.HALF_UP);

        BigDecimal commissionRate = request.getCommissionRate() != null ? request.getCommissionRate() : DEFAULT_COMMISSION_RATE;
        BigDecimal commissionAmount = total.multiply(commissionRate).setScale(2, RoundingMode.HALF_UP);
        BigDecimal providerPayout = total.subtract(commissionAmount).setScale(2, RoundingMode.HALF_UP);

        Invoice invoice = Invoice.builder()
                .requestId(request.getRequestId())
                .providerId(request.getProviderId())
                .driverId(request.getDriverId())
                .quote(quote)
                .subtotal(subtotal)
                .commissionRate(commissionRate)
                .commissionAmount(commissionAmount)
                .providerPayout(providerPayout)
                .total(total)
                .status(InvoiceStatus.PENDING)
                .createdAt(LocalDateTime.now())
                .build();

        Invoice saved = invoiceRepository.save(invoice);
        log.info("Invoice created successfully with ID: {}, Total: {} TND (Discount: {} TND)",
                saved.getId(), saved.getTotal(), discountAmount);
        return InvoiceResponse.fromEntity(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public List<InvoiceResponse> getAllInvoices() {
        return invoiceRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(InvoiceResponse::fromEntity)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public Page<InvoiceResponse> searchInvoices(String keyword, InvoiceStatus status, BigDecimal minTotal,
                                                BigDecimal maxTotal, Long driverId, Pageable pageable) {
        Specification<Invoice> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (driverId != null) {
                predicates.add(cb.equal(root.get("driverId"), driverId));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (minTotal != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("total"), minTotal));
            }
            if (maxTotal != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("total"), maxTotal));
            }
            if (keyword != null && !keyword.isBlank()) {
                String kw = keyword.trim().toLowerCase();
                List<Predicate> kwPredicates = new ArrayList<>();

                // Match serviceType if quote is present
                var quoteJoin = root.join("quote", jakarta.persistence.criteria.JoinType.LEFT);
                kwPredicates.add(cb.like(cb.lower(quoteJoin.get("serviceType").as(String.class)), "%" + kw + "%"));

                // Match numeric ID or FAC-2026-XXX suffix
                String digits = kw.replaceAll("[^0-9]", "");
                if (!digits.isEmpty()) {
                    try {
                        // Support searching "FAC-2026-002" or "2"
                        String idPart = digits.startsWith("2026") && digits.length() > 4 ? digits.substring(4) : digits;
                        long parsedId = Long.parseLong(idPart);
                        kwPredicates.add(cb.equal(root.get("id"), parsedId));
                    } catch (NumberFormatException ignored) {
                    }
                }
                predicates.add(cb.or(kwPredicates.toArray(new Predicate[0])));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        return invoiceRepository.findAll(spec, pageable).map(InvoiceResponse::fromEntity);
    }

    @Override
    @Transactional(readOnly = true)
    public InvoiceResponse getInvoiceById(Long id) {
        return invoiceRepository.findById(id)
                .map(InvoiceResponse::fromEntity)
                .orElseThrow(() -> new ResourceNotFoundException("Facture introuvable avec l'ID: " + id));
    }

    @Override
    @Transactional(readOnly = true)
    public List<InvoiceResponse> getClientInvoices(Long clientId) {
        return invoiceRepository.findByDriverIdOrderByCreatedAtDesc(clientId)
                .stream()
                .map(InvoiceResponse::fromEntity)
                .collect(Collectors.toList());
    }

    @Override
    public InvoiceResponse markAsPaid(Long id) {
        Invoice invoice = invoiceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Facture introuvable avec l'ID: " + id));

        // State Machine Check: Allowed only if status is PENDING or ISSUED
        if (invoice.getStatus() != InvoiceStatus.PENDING && invoice.getStatus() != InvoiceStatus.ISSUED) {
            throw new InvalidStatusTransitionException(
                    "Transition interdite: impossible de payer une facture avec le statut '" + invoice.getStatus()
                            + "'. Seules les factures PENDING ou ISSUED peuvent Ãªtre payÃ©es."
            );
        }

        invoice.setStatus(InvoiceStatus.PAID);
        invoice.setPaidAt(LocalDateTime.now());
        Invoice updated = invoiceRepository.save(invoice);
        log.info("Invoice {} successfully transitioned to PAID at {}", id, updated.getPaidAt());
        return InvoiceResponse.fromEntity(updated);
    }

    @Override
    public InvoiceResponse refundInvoice(Long id) {
        Invoice invoice = invoiceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Facture introuvable avec l'ID: " + id));

        // State Machine Check: Allowed only if status is PAID
        if (invoice.getStatus() != InvoiceStatus.PAID) {
            throw new InvalidStatusTransitionException(
                    "Transition interdite: impossible de rembourser une facture avec le statut '" + invoice.getStatus()
                            + "'. Seules les factures dÃ©jÃ  rÃ©glÃ©es (PAID) peuvent Ãªtre remboursÃ©es."
            );
        }

        invoice.setStatus(InvoiceStatus.REFUNDED);
        Invoice updated = invoiceRepository.save(invoice);
        log.info("Invoice {} successfully transitioned to REFUNDED", id);
        return InvoiceResponse.fromEntity(updated);
    }

    @Override
    public InvoiceResponse cancelInvoice(Long id) {
        Invoice invoice = invoiceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Facture introuvable avec l'ID: " + id));

        // State Machine Check: Allowed only if status is PENDING or DRAFT
        if (invoice.getStatus() != InvoiceStatus.PENDING && invoice.getStatus() != InvoiceStatus.DRAFT) {
            throw new InvalidStatusTransitionException(
                    "Transition interdite: impossible d'annuler une facture avec le statut '" + invoice.getStatus()
                            + "'. Seules les factures en cours (PENDING ou DRAFT) peuvent Ãªtre annulÃ©es."
            );
        }

        invoice.setStatus(InvoiceStatus.CANCELLED);
        Invoice updated = invoiceRepository.save(invoice);
        log.info("Invoice {} successfully transitioned to CANCELLED", id);
        return InvoiceResponse.fromEntity(updated);
    }

    @Override
    @Transactional(readOnly = true)
    public ProviderRevenueResponse getProviderRevenue(Long providerId) {
        List<Invoice> paidInvoices = invoiceRepository.findByProviderIdAndStatus(providerId, InvoiceStatus.PAID);

        BigDecimal grossVolume = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalCommissions = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal netPayout = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        for (Invoice inv : paidInvoices) {
            if (inv.getTotal() != null) {
                grossVolume = grossVolume.add(inv.getTotal());
            }
            if (inv.getCommissionAmount() != null) {
                totalCommissions = totalCommissions.add(inv.getCommissionAmount());
            }
            if (inv.getProviderPayout() != null) {
                netPayout = netPayout.add(inv.getProviderPayout());
            }
        }

        List<InvoiceResponse> invoiceResponses = paidInvoices.stream()
                .map(InvoiceResponse::fromEntity)
                .collect(Collectors.toList());

        return ProviderRevenueResponse.builder()
                .providerId(providerId)
                .grossVolume(grossVolume)
                .totalCommissions(totalCommissions)
                .netPayout(netPayout)
                .paidInvoicesCount((long) paidInvoices.size())
                .paidInvoices(invoiceResponses)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public BillingStatsResponse getBillingStats() {
        List<Invoice> all = invoiceRepository.findAll();

        long pending = all.stream().filter(i -> i.getStatus() == InvoiceStatus.PENDING).count();
        long paid = all.stream().filter(i -> i.getStatus() == InvoiceStatus.PAID).count();
        long refunded = all.stream().filter(i -> i.getStatus() == InvoiceStatus.REFUNDED).count();
        long cancelled = all.stream().filter(i -> i.getStatus() == InvoiceStatus.CANCELLED).count();

        BigDecimal grossVolume = all.stream()
                .filter(i -> i.getStatus() == InvoiceStatus.PAID && i.getTotal() != null)
                .map(Invoice::getTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal totalCommission = all.stream()
                .filter(i -> i.getStatus() == InvoiceStatus.PAID && i.getCommissionAmount() != null)
                .map(Invoice::getCommissionAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal totalPayout = all.stream()
                .filter(i -> i.getStatus() == InvoiceStatus.PAID && i.getProviderPayout() != null)
                .map(Invoice::getProviderPayout)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        return new BillingStatsResponse(
                all.size(),
                pending,
                paid,
                refunded,
                cancelled,
                grossVolume,
                totalCommission,
                totalPayout
        );
    }

    @Override
    public SubscriptionResponse createSubscription(SubscriptionRequest request) {
        Long userId = request.getUserId();
        UserType userType = request.getUserType() != null ? request.getUserType() : UserType.CLIENT;
        PlanType plan = request.getPlan();

        // Expire any existing active subscription for this user
        subscriptionRepository.findFirstByUserIdAndUserTypeAndStatus(userId, userType, SubscriptionStatus.ACTIVE)
                .ifPresent(existing -> {
                    existing.setStatus(SubscriptionStatus.CANCELLED);
                    subscriptionRepository.save(existing);
                    log.info("Cancelled previous active subscription ID: {} for user: {}", existing.getId(), userId);
                });

        BigDecimal fee = request.getMonthlyFee();
        if (fee == null) {
            fee = switch (plan) {
                case FREE -> BigDecimal.valueOf(0.00);
                case SILVER -> BigDecimal.valueOf(29.00);
                case GOLD -> BigDecimal.valueOf(59.00);
            };
        }

        LocalDate now = LocalDate.now();
        Subscription subscription = Subscription.builder()
                .userId(userId)
                .userType(userType)
                .plan(plan)
                .monthlyFee(fee.setScale(2, RoundingMode.HALF_UP))
                .startDate(now)
                .endDate(now.plusMonths(1))
                .status(SubscriptionStatus.ACTIVE)
                .autoRenew(request.getAutoRenew() != null ? request.getAutoRenew() : true)
                .build();

        Subscription saved = subscriptionRepository.save(subscription);
        log.info("Activated subscription ID: {} for user: {} (Plan: {})", saved.getId(), userId, saved.getPlan());
        return SubscriptionResponse.fromEntity(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public SubscriptionResponse getActiveSubscription(Long userId) {
        return subscriptionRepository.findFirstByUserIdAndUserTypeAndStatus(userId, UserType.CLIENT, SubscriptionStatus.ACTIVE)
                .map(SubscriptionResponse::fromEntity)
                .orElseGet(() -> SubscriptionResponse.builder()
                        .userId(userId)
                        .userType(UserType.CLIENT)
                        .plan(PlanType.FREE)
                        .monthlyFee(BigDecimal.valueOf(0.00).setScale(2, RoundingMode.HALF_UP))
                        .startDate(LocalDate.now())
                        .endDate(LocalDate.now().plusYears(1))
                        .status(SubscriptionStatus.ACTIVE)
                        .autoRenew(false)
                        .discountPercent(0)
                        .build());
    }
}
