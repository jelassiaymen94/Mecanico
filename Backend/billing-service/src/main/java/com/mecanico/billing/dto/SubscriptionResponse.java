package com.mecanico.billing.dto;

import com.mecanico.billing.entity.PlanType;
import com.mecanico.billing.entity.Subscription;
import com.mecanico.billing.entity.SubscriptionStatus;
import com.mecanico.billing.entity.UserType;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

public class SubscriptionResponse {
    private Long id;
    private Long userId;
    private UserType userType;
    private PlanType plan;
    private BigDecimal monthlyFee;
    private BigDecimal originalFee;
    private BigDecimal silverUpgradeDiscount;
    private Integer pointsRedeemed;
    private BigDecimal pointsDiscount;
    private BigDecimal finalAmount;
    private Integer remainingPoints;
    private String paymentMethod;
    private String cardLast4;
    private LocalDate startDate;
    private LocalDate endDate;
    private Long remainingDays;
    private SubscriptionStatus status;
    private Boolean autoRenew;
    private Integer discountPercent;
    private Integer loyaltyPoints;
    private Integer reservedPoints;
    private Integer availablePoints;

    public SubscriptionResponse() {}

    public static int renewalCostForPlan(PlanType plan) {
        if (plan == PlanType.GOLD) return 1180;
        if (plan == PlanType.SILVER) return 580;
        return 0;
    }

    public SubscriptionResponse(Long id, Long userId, UserType userType, PlanType plan, BigDecimal monthlyFee,
                                LocalDate startDate, LocalDate endDate, SubscriptionStatus status,
                                Boolean autoRenew, Integer discountPercent, Integer loyaltyPoints) {
        this.id = id;
        this.userId = userId;
        this.userType = userType;
        this.plan = plan;
        this.monthlyFee = monthlyFee;
        this.originalFee = monthlyFee;
        this.pointsRedeemed = 0;
        this.pointsDiscount = BigDecimal.ZERO;
        this.finalAmount = monthlyFee;
        this.loyaltyPoints = loyaltyPoints != null ? loyaltyPoints : 0;
        this.remainingPoints = this.loyaltyPoints;
        int cost = renewalCostForPlan(plan);
        this.reservedPoints = (cost > 0 && this.loyaltyPoints >= cost) ? cost : 0;
        this.availablePoints = Math.max(0, this.loyaltyPoints - this.reservedPoints);
        this.startDate = startDate;
        this.endDate = endDate;
        this.remainingDays = computeRemainingDays(endDate);
        this.status = status;
        this.autoRenew = autoRenew;
        this.discountPercent = discountPercent;
    }

    public static long computeRemainingDays(LocalDate endDate) {
        if (endDate == null) return 0L;
        return Math.max(0L, ChronoUnit.DAYS.between(LocalDate.now(), endDate));
    }

    public static SubscriptionResponse fromEntity(Subscription subscription) {
        if (subscription == null) return null;
        int discount = 0;
        if (subscription.getPlan() == PlanType.GOLD) {
            discount = 15;
        } else if (subscription.getPlan() == PlanType.SILVER) {
            discount = 5;
        }
        int pts = subscription.getLoyaltyPoints() != null ? subscription.getLoyaltyPoints() : 0;

        SubscriptionResponse res = new SubscriptionResponse(
                subscription.getId(),
                subscription.getUserId(),
                subscription.getUserType(),
                subscription.getPlan(),
                subscription.getMonthlyFee(),
                subscription.getStartDate(),
                subscription.getEndDate(),
                subscription.getStatus(),
                subscription.getAutoRenew(),
                discount,
                pts
        );
        res.setOriginalFee(subscription.getOriginalFee() != null ? subscription.getOriginalFee() : subscription.getMonthlyFee());
        res.setSilverUpgradeDiscount(subscription.getSilverUpgradeDiscount() != null ? subscription.getSilverUpgradeDiscount() : BigDecimal.ZERO);
        res.setPointsRedeemed(subscription.getPointsRedeemed() != null ? subscription.getPointsRedeemed() : 0);
        res.setPointsDiscount(subscription.getPointsDiscount() != null ? subscription.getPointsDiscount() : BigDecimal.ZERO);
        res.setFinalAmount(subscription.getFinalAmount() != null ? subscription.getFinalAmount() : subscription.getMonthlyFee());
        res.setRemainingPoints(pts);
        int cost = renewalCostForPlan(subscription.getPlan());
        int reserved = (cost > 0 && pts >= cost) ? cost : 0;
        res.setReservedPoints(reserved);
        res.setAvailablePoints(Math.max(0, pts - reserved));
        res.setPaymentMethod(subscription.getPaymentMethod());
        res.setCardLast4(subscription.getCardLast4());
        res.setRemainingDays(computeRemainingDays(subscription.getEndDate()));
        return res;
    }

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
        private Integer pointsRedeemed = 0;
        private BigDecimal pointsDiscount = BigDecimal.ZERO;
        private BigDecimal finalAmount;
        private String paymentMethod;
        private String cardLast4;
        private LocalDate startDate;
        private LocalDate endDate;
        private SubscriptionStatus status;
        private Boolean autoRenew;
        private Integer discountPercent;
        private Integer loyaltyPoints = 0;

        public Builder id(Long id) { this.id = id; return this; }
        public Builder userId(Long userId) { this.userId = userId; return this; }
        public Builder userType(UserType userType) { this.userType = userType; return this; }
        public Builder plan(PlanType plan) { this.plan = plan; return this; }
        public Builder monthlyFee(BigDecimal monthlyFee) { this.monthlyFee = monthlyFee; return this; }
        public Builder originalFee(BigDecimal originalFee) { this.originalFee = originalFee; return this; }
        public Builder pointsRedeemed(Integer pointsRedeemed) { this.pointsRedeemed = pointsRedeemed; return this; }
        public Builder pointsDiscount(BigDecimal pointsDiscount) { this.pointsDiscount = pointsDiscount; return this; }
        public Builder finalAmount(BigDecimal finalAmount) { this.finalAmount = finalAmount; return this; }
        public Builder paymentMethod(String paymentMethod) { this.paymentMethod = paymentMethod; return this; }
        public Builder cardLast4(String cardLast4) { this.cardLast4 = cardLast4; return this; }
        public Builder startDate(LocalDate startDate) { this.startDate = startDate; return this; }
        public Builder endDate(LocalDate endDate) { this.endDate = endDate; return this; }
        public Builder status(SubscriptionStatus status) { this.status = status; return this; }
        public Builder autoRenew(Boolean autoRenew) { this.autoRenew = autoRenew; return this; }
        public Builder discountPercent(Integer discountPercent) { this.discountPercent = discountPercent; return this; }
        public Builder loyaltyPoints(Integer loyaltyPoints) { this.loyaltyPoints = loyaltyPoints; return this; }

        public SubscriptionResponse build() {
            SubscriptionResponse r = new SubscriptionResponse(id, userId, userType, plan, monthlyFee, startDate, endDate, status, autoRenew, discountPercent, loyaltyPoints);
            r.setOriginalFee(originalFee != null ? originalFee : monthlyFee);
            r.setPointsRedeemed(pointsRedeemed != null ? pointsRedeemed : 0);
            r.setPointsDiscount(pointsDiscount != null ? pointsDiscount : BigDecimal.ZERO);
            r.setFinalAmount(finalAmount != null ? finalAmount : monthlyFee);
            r.setRemainingPoints(loyaltyPoints != null ? loyaltyPoints : 0);
            r.setPaymentMethod(paymentMethod);
            r.setCardLast4(cardLast4);
            return r;
        }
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

    public Integer getRemainingPoints() { return remainingPoints; }
    public void setRemainingPoints(Integer remainingPoints) { this.remainingPoints = remainingPoints; }

    public String getPaymentMethod() { return paymentMethod; }
    public void setPaymentMethod(String paymentMethod) { this.paymentMethod = paymentMethod; }

    public String getCardLast4() { return cardLast4; }
    public void setCardLast4(String cardLast4) { this.cardLast4 = cardLast4; }

    public LocalDate getStartDate() { return startDate; }
    public void setStartDate(LocalDate startDate) { this.startDate = startDate; }

    public LocalDate getEndDate() { return endDate; }
    public void setEndDate(LocalDate endDate) { this.endDate = endDate; }

    public Long getRemainingDays() { return remainingDays; }
    public void setRemainingDays(Long remainingDays) { this.remainingDays = remainingDays; }

    public SubscriptionStatus getStatus() { return status; }
    public void setStatus(SubscriptionStatus status) { this.status = status; }

    public Boolean getAutoRenew() { return autoRenew; }
    public void setAutoRenew(Boolean autoRenew) { this.autoRenew = autoRenew; }

    public Integer getDiscountPercent() { return discountPercent; }
    public void setDiscountPercent(Integer discountPercent) { this.discountPercent = discountPercent; }

    public Integer getLoyaltyPoints() { return loyaltyPoints; }
    public void setLoyaltyPoints(Integer loyaltyPoints) { this.loyaltyPoints = loyaltyPoints; }

    public Integer getReservedPoints() { return reservedPoints; }
    public void setReservedPoints(Integer reservedPoints) { this.reservedPoints = reservedPoints; }

    public Integer getAvailablePoints() { return availablePoints; }
    public void setAvailablePoints(Integer availablePoints) { this.availablePoints = availablePoints; }
}
