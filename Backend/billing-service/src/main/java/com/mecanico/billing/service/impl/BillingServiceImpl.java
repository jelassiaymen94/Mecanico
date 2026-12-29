package com.mecanico.billing.service.impl;

import com.mecanico.billing.dto.*;
import com.mecanico.billing.exception.ConflictException;
import com.mecanico.billing.exception.InvalidStatusTransitionException;
import com.mecanico.billing.exception.ResourceNotFoundException;
import com.mecanico.billing.entity.*;
import com.mecanico.billing.repository.InvoiceRepository;
import com.mecanico.billing.repository.QuoteRepository;
import com.mecanico.billing.repository.SubscriptionRepository;
import com.mecanico.billing.service.BillingService;
import com.mecanico.billing.service.EmailService;
import com.mecanico.billing.service.InvoicePdfService;
import com.mecanico.billing.service.ProviderContactService;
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
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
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
    private final EmailService emailService;
    private final ProviderContactService providerContactService;

    private static final BigDecimal DISTANCE_RATE_PER_KM = BigDecimal.valueOf(2.50);
    private static final BigDecimal DEFAULT_COMMISSION_RATE = BigDecimal.valueOf(0.10);
    private static final BigDecimal POINT_VALUE_TND = BigDecimal.valueOf(0.05); // 100 points = 5 TND off
    private static final int SILVER_POINTS_THRESHOLD = 100;
    private static final int GOLD_POINTS_THRESHOLD = 300;
    private static final int BASE_PAYMENT_POINTS = 10;
    private static final BigDecimal PAYMENT_POINTS_RATE = BigDecimal.valueOf(0.10);
    private static final int MAX_LOYALTY_POINTS = 2500;
    private static final DateTimeFormatter CSV_DATE_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

    public BillingServiceImpl(QuoteRepository quoteRepository,
                              InvoiceRepository invoiceRepository,
                              SubscriptionRepository subscriptionRepository,
                              EmailService emailService,
                              ProviderContactService providerContactService) {
        this.quoteRepository = quoteRepository;
        this.invoiceRepository = invoiceRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.emailService = emailService;
        this.providerContactService = providerContactService;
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
        BigDecimal totalAfterPlanDiscount = subtotal.subtract(discountAmount).setScale(2, RoundingMode.HALF_UP);

        // Optional loyalty points redemption (100 points = 5 TND off -> 0.05 TND/point)
        // Reserved points for next month's renewal CANNOT be spent.
        int pointsRedeemed = 0;
        BigDecimal pointsDiscount = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        if (request.getRedeemPoints() != null && request.getRedeemPoints() > 0 && activeSub.isPresent()) {
            Subscription sub = activeSub.get();
            int totalPts = sub.getLoyaltyPoints() != null ? sub.getLoyaltyPoints() : 0;
            int renewalCost = planRenewalPointsCost(sub.getPlan());
            int reservedPts = (renewalCost > 0 && totalPts >= renewalCost) ? renewalCost : 0;
            int available = Math.max(0, totalPts - reservedPts);
            if (request.getRedeemPoints() > available) {
                throw new IllegalArgumentException(
                        "Cannot redeem " + request.getRedeemPoints() + " pts: " + reservedPts
                                + " pts are reserved for " + sub.getPlan() + " renewal. Available points: " + available + "."
                );
            }
            int redeemable = Math.min(request.getRedeemPoints(), available);
            if (redeemable > 0) {
                BigDecimal rawPointsDiscount = BigDecimal.valueOf(redeemable)
                        .multiply(POINT_VALUE_TND)
                        .setScale(2, RoundingMode.HALF_UP);
                if (rawPointsDiscount.compareTo(totalAfterPlanDiscount) > 0) {
                    pointsDiscount = totalAfterPlanDiscount;
                    pointsRedeemed = totalAfterPlanDiscount.divide(POINT_VALUE_TND, 0, RoundingMode.DOWN).intValue();
                } else {
                    pointsDiscount = rawPointsDiscount;
                    pointsRedeemed = redeemable;
                }
                sub.setLoyaltyPoints(Math.max(0, totalPts - pointsRedeemed));
                subscriptionRepository.save(sub);
                log.info("Redeemed {} loyalty points (-{} TND) for driver ID: {} (reserved: {} pts)",
                        pointsRedeemed, pointsDiscount, request.getDriverId(), reservedPts);
            }
        }

        BigDecimal totalDiscount = discountAmount.add(pointsDiscount).setScale(2, RoundingMode.HALF_UP);
        BigDecimal total = subtotal.subtract(totalDiscount).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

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
        log.info("Invoice created successfully with ID: {}, Total: {} TND (Discount: {} TND, Redeemed: {} pts)",
                saved.getId(), saved.getTotal(), totalDiscount, pointsRedeemed);
        InvoiceResponse response = InvoiceResponse.fromEntity(saved);
        emailService.sendInvoiceConfirmedEmail(response);
        return response;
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
        return markAsPaid(id, null);
    }

    @Override
    public InvoiceResponse markAsPaid(Long id, Integer redeemPoints) {
        Invoice invoice = invoiceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Facture introuvable avec l'ID: " + id));

        // State Machine Check: Allowed only if status is PENDING or ISSUED
        if (invoice.getStatus() != InvoiceStatus.PENDING && invoice.getStatus() != InvoiceStatus.ISSUED) {
            throw new InvalidStatusTransitionException(
                    "Transition interdite: impossible de payer une facture avec le statut '" + invoice.getStatus()
                            + "'. Seules les factures PENDING ou ISSUED peuvent être payées."
            );
        }

        // Optional driver-side loyalty points redemption at payment time (100 pts = 5.00 TND off)
        if (redeemPoints != null && redeemPoints > 0) {
            Subscription sub = subscriptionRepository
                    .findFirstByUserIdAndUserTypeAndStatus(invoice.getDriverId(), UserType.CLIENT, SubscriptionStatus.ACTIVE)
                    .orElseThrow(() -> new IllegalArgumentException("No active subscription/loyalty balance found."));
            int totalPts = sub.getLoyaltyPoints() != null ? sub.getLoyaltyPoints() : 0;
            int renewalCost = planRenewalPointsCost(sub.getPlan());
            int reservedPts = (renewalCost > 0 && totalPts >= renewalCost) ? renewalCost : 0;
            int available = Math.max(0, totalPts - reservedPts);
            if (redeemPoints > available) {
                throw new IllegalArgumentException(
                        "Cannot redeem " + redeemPoints + " pts: " + reservedPts
                                + " pts are reserved for " + sub.getPlan() + " renewal. Available points: " + available + "."
                );
            }
            BigDecimal currentTotal = invoice.getTotal() != null ? invoice.getTotal() : BigDecimal.ZERO;
            BigDecimal discount = BigDecimal.valueOf(redeemPoints)
                    .multiply(POINT_VALUE_TND)
                    .setScale(2, RoundingMode.HALF_UP);
            int actualRedeemed = redeemPoints;
            if (discount.compareTo(currentTotal) > 0) {
                discount = currentTotal;
                actualRedeemed = currentTotal.divide(POINT_VALUE_TND, 0, RoundingMode.DOWN).intValue();
            }
            BigDecimal newTotal = currentTotal.subtract(discount).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
            BigDecimal rate = invoice.getCommissionRate() != null ? invoice.getCommissionRate() : DEFAULT_COMMISSION_RATE;
            BigDecimal newCommission = newTotal.multiply(rate).setScale(2, RoundingMode.HALF_UP);
            BigDecimal newPayout = newTotal.subtract(newCommission).setScale(2, RoundingMode.HALF_UP);

            invoice.setTotal(newTotal);
            invoice.setCommissionAmount(newCommission);
            invoice.setProviderPayout(newPayout);

            sub.setLoyaltyPoints(Math.max(0, totalPts - actualRedeemed));
            subscriptionRepository.save(sub);
            log.info("Driver {} redeemed {} pts (-{} TND) paying invoice {} (new total: {} TND)",
                    invoice.getDriverId(), actualRedeemed, discount, id, newTotal);
        }

        invoice.setStatus(InvoiceStatus.PAID);
        invoice.setPaidAt(LocalDateTime.now());
        Invoice updated = invoiceRepository.save(invoice);
        log.info("Invoice {} successfully transitioned to PAID at {}", id, updated.getPaidAt());

        // Award loyalty points: 10 + floor(finalPaidAmount * 0.10), capped at 2500 pts
        awardLoyaltyPointsAndUpgradeTier(updated.getDriverId(), updated.getTotal());

        InvoiceResponse response = InvoiceResponse.fromEntity(updated);
        emailService.sendInvoicePaidEmail(response);
        return response;
    }

    private int calculateEarnedPoints(BigDecimal paidAmount) {
        if (paidAmount == null || paidAmount.compareTo(BigDecimal.ZERO) <= 0) {
            return 0;
        }
        int bonus = paidAmount.multiply(PAYMENT_POINTS_RATE).setScale(0, RoundingMode.FLOOR).intValue();
        return BASE_PAYMENT_POINTS + bonus;
    }

    private void awardLoyaltyPointsAndUpgradeTier(Long driverId, BigDecimal paidTotal) {
        if (driverId == null || paidTotal == null || paidTotal.compareTo(BigDecimal.ZERO) <= 0) {
            return;
        }

        Subscription sub = subscriptionRepository
                .findFirstByUserIdAndUserTypeAndStatus(driverId, UserType.CLIENT, SubscriptionStatus.ACTIVE)
                .orElseGet(() -> Subscription.builder()
                        .userId(driverId)
                        .userType(UserType.CLIENT)
                        .plan(PlanType.FREE)
                        .monthlyFee(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP))
                        .startDate(LocalDate.now())
                        .endDate(LocalDate.now().plusMonths(1))
                        .status(SubscriptionStatus.ACTIVE)
                        .autoRenew(false)
                        .loyaltyPoints(0)
                        .build());

        int currentPoints = sub.getLoyaltyPoints() != null ? sub.getLoyaltyPoints() : 0;
        int rawEarned = calculateEarnedPoints(paidTotal);
        int newTotalPoints = Math.min(MAX_LOYALTY_POINTS, currentPoints + rawEarned);
        int earnedPoints = newTotalPoints - currentPoints;
        sub.setLoyaltyPoints(newTotalPoints);

        // Paying an invoice ONLY awards loyalty points — it never automatically upgrades the subscription tier.
        Subscription savedSub = subscriptionRepository.save(sub);
        log.info("Awarded +{} loyalty points to driver {} for {} TND (total: {}/{} pts, plan: {})",
                earnedPoints, driverId, paidTotal, newTotalPoints, MAX_LOYALTY_POINTS, savedSub.getPlan());

        if (earnedPoints > 0) {
            emailService.sendLoyaltyPointsEarnedEmail(
                    driverId, paidTotal, earnedPoints, newTotalPoints, savedSub.getPlan().name());
        }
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
        InvoiceResponse response = InvoiceResponse.fromEntity(updated);
        emailService.sendInvoiceRefundedEmail(response);
        return response;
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
        InvoiceResponse response = InvoiceResponse.fromEntity(updated);
        emailService.sendInvoiceCancelledEmail(response);
        return response;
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
    public byte[] exportProviderRevenueCsv(Long providerId) {
        List<Invoice> invoices = invoiceRepository.findByProviderIdAndStatusInOrderByCreatedAtDesc(
                providerId, List.of(InvoiceStatus.PAID, InvoiceStatus.REFUNDED));

        StringBuilder csv = new StringBuilder();
        // UTF-8 BOM + semicolon delimiter for automatic column splitting in French/Tunisian Excel
        csv.append('\uFEFF');
        csv.append("Reference;Date;Provider;Service;Subtotal_TND;Discount_TND;Total_TND;Commission_10pct_TND;Provider_Payout_TND;Status\n");

        String resolvedProviderName = providerContactService.getProviderName(providerId);

        for (Invoice inv : invoices) {
            boolean isRefunded = inv.getStatus() == InvoiceStatus.REFUNDED;
            String ref = isRefunded
                    ? InvoicePdfService.formatCreditNoteRefCode(inv.getId())
                    : InvoicePdfService.formatRefCode(inv.getId());
            LocalDateTime date = inv.getPaidAt() != null ? inv.getPaidAt() : inv.getCreatedAt();
            String dateStr = date != null ? date.format(CSV_DATE_FMT) : "";
            String service = (inv.getQuote() != null && inv.getQuote().getServiceType() != null)
                    ? inv.getQuote().getServiceType().name()
                    : "ASSISTANCE";

            BigDecimal subtotal = inv.getSubtotal() != null ? inv.getSubtotal() : BigDecimal.ZERO;
            BigDecimal total = inv.getTotal() != null ? inv.getTotal() : BigDecimal.ZERO;
            BigDecimal discount = subtotal.compareTo(total) > 0 ? subtotal.subtract(total) : BigDecimal.ZERO;
            BigDecimal commission = inv.getCommissionAmount() != null ? inv.getCommissionAmount() : BigDecimal.ZERO;
            BigDecimal payout = inv.getProviderPayout() != null ? inv.getProviderPayout() : BigDecimal.ZERO;

            csv.append(escapeCsv(ref)).append(';')
                    .append(escapeCsv(dateStr)).append(';')
                    .append(escapeCsv(resolvedProviderName)).append(';')
                    .append(escapeCsv(service)).append(';')
                    .append(formatMoneyCsv(subtotal)).append(';')
                    .append(formatMoneyCsv(discount)).append(';')
                    .append(formatMoneyCsv(total)).append(';')
                    .append(formatMoneyCsv(commission)).append(';')
                    .append(formatMoneyCsv(payout)).append(';')
                    .append(inv.getStatus().name())
                    .append('\n');
        }

        return csv.toString().getBytes(StandardCharsets.UTF_8);
    }

    private String formatMoneyCsv(BigDecimal value) {
        return value.setScale(2, RoundingMode.HALF_UP).toPlainString();
    }

    private String escapeCsv(String value) {
        if (value == null) {
            return "";
        }
        if (value.contains(";") || value.contains("\"") || value.contains("\n")) {
            return "\"" + value.replace("\"", "\"\"") + "\"";
        }
        return value;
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

        // Check existing active subscription: prevent duplicate same-plan activation, preserve accumulated loyalty points
        Optional<Subscription> existingOpt = subscriptionRepository
                .findFirstByUserIdAndUserTypeAndStatus(userId, userType, SubscriptionStatus.ACTIVE);

        int totalExistingPoints = 0;
        int reservedExistingPoints = 0;
        int availablePoints = 0;
        boolean upgradingFromActiveSilver = false;
        if (existingOpt.isPresent()) {
            Subscription existing = existingOpt.get();
            boolean stillActiveCycle = existing.getEndDate() == null || existing.getEndDate().isAfter(LocalDate.now());
            if (existing.getPlan() == plan && stillActiveCycle) {
                throw new ConflictException(
                        "L'utilisateur possède déjà un abonnement actif sur le plan " + plan + "."
                );
            }
            // No mid-month downgrade allowed while active cycle is still running
            if (stillActiveCycle && planRank(plan) < planRank(existing.getPlan())) {
                throw new IllegalArgumentException(
                        "Cannot downgrade from " + existing.getPlan() + " until " + existing.getEndDate() + "."
                );
            }
            upgradingFromActiveSilver = stillActiveCycle && existing.getPlan() == PlanType.SILVER && plan == PlanType.GOLD;
            totalExistingPoints = existing.getLoyaltyPoints() != null ? existing.getLoyaltyPoints() : 0;
            int renewalCost = planRenewalPointsCost(existing.getPlan());
            reservedExistingPoints = (renewalCost > 0 && totalExistingPoints >= renewalCost) ? renewalCost : 0;
            availablePoints = Math.max(0, totalExistingPoints - reservedExistingPoints);
            existing.setStatus(SubscriptionStatus.CANCELLED);
            subscriptionRepository.save(existing);
            log.info("Closed previous active subscription ID: {} (Plan: {}) for user: {} — total: {} pts, reserved: {} pts, available: {} pts",
                    existing.getId(), existing.getPlan(), userId, totalExistingPoints, reservedExistingPoints, availablePoints);
        }

        BigDecimal originalFee = request.getMonthlyFee();
        if (originalFee == null) {
            originalFee = defaultPlanFee(plan);
        }
        originalFee = originalFee.setScale(2, RoundingMode.HALF_UP);

        // 50% SILVER Upgrade Credit (-14.50 TND = 50% of 29.00 TND) when active SILVER upgrades to GOLD
        BigDecimal silverUpgradeDiscount = upgradingFromActiveSilver
                ? BigDecimal.valueOf(14.50).setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal feeAfterSilverCredit = originalFee.subtract(silverUpgradeDiscount).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        // Flexible loyalty points redemption (100 pts = 5.00 TND -> 0.05 TND/pt), strictly capped at availablePoints
        int requestedPoints = request.getRedeemPoints() != null ? Math.max(0, request.getRedeemPoints()) : 0;
        if (plan != PlanType.FREE && requestedPoints > availablePoints) {
            throw new IllegalArgumentException(
                    "Cannot redeem " + requestedPoints + " pts: " + reservedExistingPoints
                            + " pts are reserved for renewal. Available points: " + availablePoints + "."
            );
        }

        int pointsRedeemed = 0;
        BigDecimal pointsDiscount = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        if (plan != PlanType.FREE && requestedPoints > 0 && availablePoints > 0 && feeAfterSilverCredit.compareTo(BigDecimal.ZERO) > 0) {
            int maxRedeemableForFee = feeAfterSilverCredit.divide(POINT_VALUE_TND, 0, RoundingMode.CEILING).intValue();
            pointsRedeemed = Math.min(Math.min(requestedPoints, availablePoints), maxRedeemableForFee);
            pointsDiscount = BigDecimal.valueOf(pointsRedeemed)
                    .multiply(POINT_VALUE_TND)
                    .setScale(2, RoundingMode.HALF_UP);
            if (pointsDiscount.compareTo(feeAfterSilverCredit) > 0) {
                pointsDiscount = feeAfterSilverCredit;
            }
        }

        int remainingPoints = Math.max(0, totalExistingPoints - pointsRedeemed);
        BigDecimal finalAmount = feeAfterSilverCredit.subtract(pointsDiscount).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        String normalizedMethod = normalizePaymentMethod(request.getPaymentMethod(), plan, finalAmount);
        String sanitizedLast4 = sanitizeCardLast4(request.getCardLast4());
        if ("ADMIN_OVERRIDE".equals(normalizedMethod)) {
            sanitizedLast4 = null;
            finalAmount = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }

        // Award 10 pts + 10% of paid amount on paid subscription checkout (capped at 2500 pts)
        int pointsEarnedOnSub = 0;
        if (plan != PlanType.FREE && finalAmount.compareTo(BigDecimal.ZERO) > 0 && !"ADMIN_OVERRIDE".equals(normalizedMethod)) {
            int beforeAdd = remainingPoints;
            remainingPoints = Math.min(MAX_LOYALTY_POINTS, remainingPoints + calculateEarnedPoints(finalAmount));
            pointsEarnedOnSub = remainingPoints - beforeAdd;
        }

        // Always start a fresh 1-month cycle starting today
        LocalDate now = LocalDate.now();
        Subscription subscription = Subscription.builder()
                .userId(userId)
                .userType(userType)
                .plan(plan)
                .monthlyFee(originalFee)
                .originalFee(originalFee)
                .silverUpgradeDiscount(silverUpgradeDiscount)
                .pointsRedeemed(pointsRedeemed)
                .pointsDiscount(pointsDiscount)
                .finalAmount(finalAmount)
                .paymentMethod(normalizedMethod)
                .cardLast4(sanitizedLast4)
                .startDate(now)
                .endDate(now.plusMonths(1))
                .status(SubscriptionStatus.ACTIVE)
                .autoRenew(request.getAutoRenew() != null ? request.getAutoRenew() : (plan != PlanType.FREE))
                .loyaltyPoints(remainingPoints)
                .build();

        Subscription saved = subscriptionRepository.save(subscription);
        log.info("Activated subscription ID: {} for user: {} (Plan: {}, Valid: {} -> {}, Redeemed: {} pts, Earned: +{} pts, Remaining: {} pts, Payment: {}{})",
                saved.getId(), userId, saved.getPlan(), saved.getStartDate(), saved.getEndDate(),
                pointsRedeemed, pointsEarnedOnSub, remainingPoints, normalizedMethod,
                sanitizedLast4 != null ? " ****" + sanitizedLast4 : "");

        SubscriptionResponse response = SubscriptionResponse.fromEntity(saved);
        if (plan != PlanType.FREE) {
            emailService.sendSubscriptionReceiptEmail(response, pointsEarnedOnSub);
            if (pointsEarnedOnSub > 0) {
                emailService.sendLoyaltyPointsEarnedEmail(
                        userId, finalAmount, pointsEarnedOnSub, remainingPoints, saved.getPlan().name());
            }
        }
        return response;
    }

    @Override
    public SubscriptionResponse getActiveSubscription(Long userId) {
        Optional<Subscription> activeOpt = subscriptionRepository
                .findFirstByUserIdAndUserTypeAndStatus(userId, UserType.CLIENT, SubscriptionStatus.ACTIVE);

        if (activeOpt.isEmpty()) {
            return SubscriptionResponse.builder()
                    .userId(userId)
                    .userType(UserType.CLIENT)
                    .plan(PlanType.FREE)
                    .monthlyFee(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP))
                    .originalFee(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP))
                    .finalAmount(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP))
                    .startDate(LocalDate.now())
                    .endDate(LocalDate.now().plusMonths(1))
                    .status(SubscriptionStatus.ACTIVE)
                    .autoRenew(false)
                    .discountPercent(0)
                    .loyaltyPoints(0)
                    .build();
        }

        Subscription sub = activeOpt.get();
        if (sub.getPlan() != PlanType.FREE && sub.getEndDate() != null && !sub.getEndDate().isAfter(LocalDate.now())) {
            sub = handleEndOfMonthRenewal(sub);
        }
        return SubscriptionResponse.fromEntity(sub);
    }

    @Override
    @Transactional(readOnly = true)
    public SubscriptionResponse getSubscriptionById(Long id) {
        return subscriptionRepository.findById(id)
                .map(SubscriptionResponse::fromEntity)
                .orElseThrow(() -> new ResourceNotFoundException("Abonnement introuvable avec l'ID: " + id));
    }

    @Override
    public List<SubscriptionResponse> processExpiredSubscriptions() {
        LocalDate today = LocalDate.now();
        List<Subscription> activeSubs = subscriptionRepository.findByStatus(SubscriptionStatus.ACTIVE);
        List<SubscriptionResponse> processed = new ArrayList<>();
        for (Subscription sub : activeSubs) {
            if (sub.getPlan() != PlanType.FREE && sub.getEndDate() != null && !sub.getEndDate().isAfter(today)) {
                Subscription updated = handleEndOfMonthRenewal(sub);
                processed.add(SubscriptionResponse.fromEntity(updated));
            }
        }
        return processed;
    }

    private Subscription handleEndOfMonthRenewal(Subscription sub) {
        LocalDate today = LocalDate.now();
        int available = sub.getLoyaltyPoints() != null ? sub.getLoyaltyPoints() : 0;
        int renewalCostPts = planRenewalPointsCost(sub.getPlan());
        BigDecimal fee = defaultPlanFee(sub.getPlan());

        if (available >= renewalCostPts && renewalCostPts > 0) {
            int remaining = available - renewalCostPts;
            sub.setLoyaltyPoints(remaining);
            sub.setPointsRedeemed(renewalCostPts);
            sub.setPointsDiscount(fee);
            sub.setOriginalFee(fee);
            sub.setFinalAmount(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
            sub.setPaymentMethod("POINTS");
            sub.setCardLast4(null);
            sub.setStartDate(today);
            sub.setEndDate(today.plusMonths(1));
            Subscription saved = subscriptionRepository.save(sub);
            log.info("Auto-renewed {} subscription ID: {} for user: {} using {} pts (remaining: {} pts)",
                    saved.getPlan(), saved.getId(), saved.getUserId(), renewalCostPts, remaining);
            return saved;
        }

        // Not enough points -> downgrade to FREE while preserving ALL accumulated loyalty points
        PlanType oldPlan = sub.getPlan();
        sub.setStatus(SubscriptionStatus.EXPIRED);
        subscriptionRepository.save(sub);

        Subscription downgraded = Subscription.builder()
                .userId(sub.getUserId())
                .userType(sub.getUserType())
                .plan(PlanType.FREE)
                .monthlyFee(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP))
                .originalFee(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP))
                .pointsRedeemed(0)
                .pointsDiscount(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP))
                .finalAmount(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP))
                .paymentMethod("FREE")
                .startDate(today)
                .endDate(today.plusMonths(1))
                .status(SubscriptionStatus.ACTIVE)
                .autoRenew(false)
                .loyaltyPoints(available)
                .build();

        Subscription saved = subscriptionRepository.save(downgraded);
        log.info("Downgraded expired {} subscription for user: {} to FREE (insufficient points: {}/{}) — preserved all {} pts",
                oldPlan, sub.getUserId(), available, renewalCostPts, available);
        return saved;
    }

    private int planRank(PlanType plan) {
        return switch (plan) {
            case FREE -> 0;
            case SILVER -> 1;
            case GOLD -> 2;
        };
    }

    private BigDecimal defaultPlanFee(PlanType plan) {
        return switch (plan) {
            case FREE -> BigDecimal.valueOf(0.00).setScale(2, RoundingMode.HALF_UP);
            case SILVER -> BigDecimal.valueOf(29.00).setScale(2, RoundingMode.HALF_UP);
            case GOLD -> BigDecimal.valueOf(59.00).setScale(2, RoundingMode.HALF_UP);
        };
    }

    private int planRenewalPointsCost(PlanType plan) {
        return switch (plan) {
            case FREE -> 0;
            case SILVER -> 580; // 29.00 TND / 0.05
            case GOLD -> 1180;  // 59.00 TND / 0.05
        };
    }

    private String normalizePaymentMethod(String method, PlanType plan, BigDecimal finalAmount) {
        if (plan == PlanType.FREE) return "FREE";
        if (method != null && !method.isBlank()) {
            return switch (method.trim().toUpperCase()) {
                case "EDINAR", "E-DINAR" -> "EDINAR";
                case "ZITOUNA" -> "ZITOUNA";
                case "BH" -> "BH";
                case "BNA" -> "BNA";
                case "VISA_MASTERCARD", "VISA", "MASTERCARD" -> "VISA_MASTERCARD";
                case "ADMIN_OVERRIDE" -> "ADMIN_OVERRIDE";
                case "POINTS" -> "POINTS";
                default -> method.trim().toUpperCase();
            };
        }
        return finalAmount.compareTo(BigDecimal.ZERO) == 0 ? "POINTS" : "EDINAR";
    }

    private String sanitizeCardLast4(String cardLast4) {
        if (cardLast4 == null || cardLast4.isBlank()) return null;
        String digits = cardLast4.replaceAll("[^0-9]", "");
        if (digits.isEmpty()) return null;
        return digits.length() > 4 ? digits.substring(digits.length() - 4) : digits;
    }
}
