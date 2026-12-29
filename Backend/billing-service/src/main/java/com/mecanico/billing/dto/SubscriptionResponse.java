package com.mecanico.billing.dto;

import com.mecanico.billing.entity.PlanType;
import com.mecanico.billing.entity.Subscription;
import com.mecanico.billing.entity.SubscriptionStatus;
import com.mecanico.billing.entity.UserType;

import java.math.BigDecimal;
import java.time.LocalDate;

public class SubscriptionResponse {
    private Long id;
    private Long userId;
    private UserType userType;
    private PlanType plan;
    private BigDecimal monthlyFee;
    private LocalDate startDate;
    private LocalDate endDate;
    private SubscriptionStatus status;
    private Boolean autoRenew;
    private Integer discountPercent;
    private Integer loyaltyPoints;

    public SubscriptionResponse() {}

    public SubscriptionResponse(Long id, Long userId, UserType userType, PlanType plan, BigDecimal monthlyFee,
                                LocalDate startDate, LocalDate endDate, SubscriptionStatus status,
                                Boolean autoRenew, Integer discountPercent) {
        this(id, userId, userType, plan, monthlyFee, startDate, endDate, status, autoRenew, discountPercent, 0);
    }

    public SubscriptionResponse(Long id, Long userId, UserType userType, PlanType plan, BigDecimal monthlyFee,
                                LocalDate startDate, LocalDate endDate, SubscriptionStatus status,
                                Boolean autoRenew, Integer discountPercent, Integer loyaltyPoints) {
        this.id = id;
        this.userId = userId;
        this.userType = userType;
        this.plan = plan;
        this.monthlyFee = monthlyFee;
        this.startDate = startDate;
        this.endDate = endDate;
        this.status = status;
        this.autoRenew = autoRenew;
        this.discountPercent = discountPercent;
        this.loyaltyPoints = loyaltyPoints != null ? loyaltyPoints : 0;
    }

    public static SubscriptionResponse fromEntity(Subscription subscription) {
        if (subscription == null) return null;
        int discount = 0;
        if (subscription.getPlan() == PlanType.GOLD) {
            discount = 15;
        } else if (subscription.getPlan() == PlanType.SILVER) {
            discount = 5;
        }

        return new SubscriptionResponse(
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
                subscription.getLoyaltyPoints() != null ? subscription.getLoyaltyPoints() : 0
        );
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
        public Builder startDate(LocalDate startDate) { this.startDate = startDate; return this; }
        public Builder endDate(LocalDate endDate) { this.endDate = endDate; return this; }
        public Builder status(SubscriptionStatus status) { this.status = status; return this; }
        public Builder autoRenew(Boolean autoRenew) { this.autoRenew = autoRenew; return this; }
        public Builder discountPercent(Integer discountPercent) { this.discountPercent = discountPercent; return this; }
        public Builder loyaltyPoints(Integer loyaltyPoints) { this.loyaltyPoints = loyaltyPoints; return this; }

        public SubscriptionResponse build() {
            return new SubscriptionResponse(id, userId, userType, plan, monthlyFee, startDate, endDate, status, autoRenew, discountPercent, loyaltyPoints);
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

    public LocalDate getStartDate() { return startDate; }
    public void setStartDate(LocalDate startDate) { this.startDate = startDate; }

    public LocalDate getEndDate() { return endDate; }
    public void setEndDate(LocalDate endDate) { this.endDate = endDate; }

    public SubscriptionStatus getStatus() { return status; }
    public void setStatus(SubscriptionStatus status) { this.status = status; }

    public Boolean getAutoRenew() { return autoRenew; }
    public void setAutoRenew(Boolean autoRenew) { this.autoRenew = autoRenew; }

    public Integer getDiscountPercent() { return discountPercent; }
    public void setDiscountPercent(Integer discountPercent) { this.discountPercent = discountPercent; }

    public Integer getLoyaltyPoints() { return loyaltyPoints; }
    public void setLoyaltyPoints(Integer loyaltyPoints) { this.loyaltyPoints = loyaltyPoints; }
}
