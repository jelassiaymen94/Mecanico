package com.mecanico.billing.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Subscription (Abonnement) Entity
 * Tracks active roadside assistance tiers (FREE, SILVER, GOLD), loyalty points, and checkout receipt fields.
 * NOTE: Never stores full card numbers or CVV — only paymentMethod and optional cardLast4.
 */
@Entity
@Table(name = "subscriptions")
public class Subscription {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private UserType userType;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PlanType plan;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal monthlyFee;

    @Column(precision = 10, scale = 2)
    private BigDecimal originalFee;

    @Column(precision = 10, scale = 2)
    private BigDecimal silverUpgradeDiscount;

    private Integer pointsRedeemed = 0;

    @Column(precision = 10, scale = 2)
    private BigDecimal pointsDiscount;

    @Column(precision = 10, scale = 2)
    private BigDecimal finalAmount;

    @Column(length = 30)
    private String paymentMethod;

    @Column(length = 4)
    private String cardLast4;

    @Column(nullable = false)
    private LocalDate startDate;

    private LocalDate endDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private SubscriptionStatus status;

    @Column(nullable = false)
    private Boolean autoRenew;

    @Column(nullable = false)
    private Integer loyaltyPoints = 0;

    public Subscription() {
    }

    public Subscription(Long id, Long userId, UserType userType, PlanType plan,
                        BigDecimal monthlyFee, LocalDate startDate, LocalDate endDate,
                        SubscriptionStatus status, Boolean autoRenew) {
        this(id, userId, userType, plan, monthlyFee, startDate, endDate, status, autoRenew, 0);
    }

    public Subscription(Long id, Long userId, UserType userType, PlanType plan,
                        BigDecimal monthlyFee, LocalDate startDate, LocalDate endDate,
                        SubscriptionStatus status, Boolean autoRenew, Integer loyaltyPoints) {
        this.id = id;
        this.userId = userId;
        this.userType = userType;
        this.plan = plan;
        this.monthlyFee = monthlyFee;
        this.originalFee = monthlyFee;
        this.finalAmount = monthlyFee;
        this.pointsRedeemed = 0;
        this.pointsDiscount = BigDecimal.ZERO;
        this.startDate = startDate;
        this.endDate = endDate;
        this.status = status;
        this.autoRenew = autoRenew != null ? autoRenew : true;
        this.loyaltyPoints = loyaltyPoints != null ? loyaltyPoints : 0;
    }

    @PrePersist
    public void onPrePersist() {
        if (this.startDate == null) this.startDate = LocalDate.now();
        if (this.endDate == null) this.endDate = this.startDate.plusMonths(1);
        if (this.status == null) this.status = SubscriptionStatus.ACTIVE;
        if (this.autoRenew == null) this.autoRenew = true;
        if (this.loyaltyPoints == null) this.loyaltyPoints = 0;
        if (this.pointsRedeemed == null) this.pointsRedeemed = 0;
        if (this.pointsDiscount == null) this.pointsDiscount = BigDecimal.ZERO;
        if (this.originalFee == null) this.originalFee = this.monthlyFee;
        if (this.finalAmount == null) this.finalAmount = this.monthlyFee;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public UserType getUserType() { return userType; }
    public void setUserType(UserType userType) { this.userType = userType; }

    public PlanType getPlan() { return plan; }
    public void setPlan(PlanType plan) { this.plan = plan; }

    public BigDecimal getMonthlyFee() { return monthlyFee; }
    public void setMonthlyFee(BigDecimal monthlyFee) { this.monthlyFee = monthlyFee; }

    public BigDecimal getOriginalFee() { return originalFee; }
    public void setOriginalFee(BigDecimal originalFee) { this.originalFee = originalFee; }

    public BigDecimal getSilverUpgradeDiscount() { return silverUpgradeDiscount; }
    public void setSilverUpgradeDiscount(BigDecimal silverUpgradeDiscount) { this.silverUpgradeDiscount = silverUpgradeDiscount; }

    public Integer getPointsRedeemed() { return pointsRedeemed; }
    public void setPointsRedeemed(Integer pointsRedeemed) { this.pointsRedeemed = pointsRedeemed; }

    public BigDecimal getPointsDiscount() { return pointsDiscount; }
    public void setPointsDiscount(BigDecimal pointsDiscount) { this.pointsDiscount = pointsDiscount; }

    public BigDecimal getFinalAmount() { return finalAmount; }
    public void setFinalAmount(BigDecimal finalAmount) { this.finalAmount = finalAmount; }

    public String getPaymentMethod() { return paymentMethod; }
    public void setPaymentMethod(String paymentMethod) { this.paymentMethod = paymentMethod; }

    public String getCardLast4() { return cardLast4; }
    public void setCardLast4(String cardLast4) { this.cardLast4 = cardLast4; }

    public LocalDate getStartDate() { return startDate; }
    public void setStartDate(LocalDate startDate) { this.startDate = startDate; }

    public LocalDate getEndDate() { return endDate; }
    public void setEndDate(LocalDate endDate) { this.endDate = endDate; }

    public SubscriptionStatus getStatus() { return status; }
    public void setStatus(SubscriptionStatus status) { this.status = status; }

    public Boolean getAutoRenew() { return autoRenew; }
    public void setAutoRenew(Boolean autoRenew) { this.autoRenew = autoRenew; }

    public Integer getLoyaltyPoints() { return loyaltyPoints; }
    public void setLoyaltyPoints(Integer loyaltyPoints) { this.loyaltyPoints = loyaltyPoints; }

    public static Builder builder() {
        return new Builder();
    }

    public static class Builder {
        private Long id;
        private Long userId;
        private UserType userType;
        private PlanType plan;
        private BigDecimal monthlyFee;
        private BigDecimal originalFee;
        private BigDecimal silverUpgradeDiscount = BigDecimal.ZERO;
        private Integer pointsRedeemed = 0;
        private BigDecimal pointsDiscount = BigDecimal.ZERO;
        private BigDecimal finalAmount;
        private String paymentMethod;
        private String cardLast4;
        private LocalDate startDate;
        private LocalDate endDate;
        private SubscriptionStatus status;
        private Boolean autoRenew = true;
        private Integer loyaltyPoints = 0;

        public Builder id(Long id) { this.id = id; return this; }
        public Builder userId(Long userId) { this.userId = userId; return this; }
        public Builder userType(UserType userType) { this.userType = userType; return this; }
        public Builder plan(PlanType plan) { this.plan = plan; return this; }
        public Builder monthlyFee(BigDecimal monthlyFee) { this.monthlyFee = monthlyFee; return this; }
        public Builder originalFee(BigDecimal originalFee) { this.originalFee = originalFee; return this; }
        public Builder silverUpgradeDiscount(BigDecimal silverUpgradeDiscount) { this.silverUpgradeDiscount = silverUpgradeDiscount; return this; }
        public Builder pointsRedeemed(Integer pointsRedeemed) { this.pointsRedeemed = pointsRedeemed; return this; }
        public Builder pointsDiscount(BigDecimal pointsDiscount) { this.pointsDiscount = pointsDiscount; return this; }
        public Builder finalAmount(BigDecimal finalAmount) { this.finalAmount = finalAmount; return this; }
        public Builder paymentMethod(String paymentMethod) { this.paymentMethod = paymentMethod; return this; }
        public Builder cardLast4(String cardLast4) { this.cardLast4 = cardLast4; return this; }
        public Builder startDate(LocalDate startDate) { this.startDate = startDate; return this; }
        public Builder endDate(LocalDate endDate) { this.endDate = endDate; return this; }
        public Builder status(SubscriptionStatus status) { this.status = status; return this; }
        public Builder autoRenew(Boolean autoRenew) { this.autoRenew = autoRenew; return this; }
        public Builder loyaltyPoints(Integer loyaltyPoints) { this.loyaltyPoints = loyaltyPoints; return this; }

        public Subscription build() {
            Subscription s = new Subscription(id, userId, userType, plan, monthlyFee, startDate, endDate, status, autoRenew, loyaltyPoints);
            s.setOriginalFee(originalFee != null ? originalFee : monthlyFee);
            s.setSilverUpgradeDiscount(silverUpgradeDiscount != null ? silverUpgradeDiscount : BigDecimal.ZERO);
            s.setPointsRedeemed(pointsRedeemed != null ? pointsRedeemed : 0);
            s.setPointsDiscount(pointsDiscount != null ? pointsDiscount : BigDecimal.ZERO);
            s.setFinalAmount(finalAmount != null ? finalAmount : monthlyFee);
            s.setPaymentMethod(paymentMethod);
            s.setCardLast4(cardLast4);
            return s;
        }
    }
}
