package com.mecanico.billing.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Subscription (Abonnement) Entity
 * Tracks active roadside assistance tiers (FREE, SILVER, GOLD) granting discount perks.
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
        this.startDate = startDate;
        this.endDate = endDate;
        this.status = status;
        this.autoRenew = autoRenew != null ? autoRenew : true;
        this.loyaltyPoints = loyaltyPoints != null ? loyaltyPoints : 0;
    }

    @PrePersist
    public void onPrePersist() {
        if (this.startDate == null) {
            this.startDate = LocalDate.now();
        }
        if (this.endDate == null) {
            this.endDate = this.startDate.plusMonths(1);
        }
        if (this.status == null) {
            this.status = SubscriptionStatus.ACTIVE;
        }
        if (this.autoRenew == null) {
            this.autoRenew = true;
        }
        if (this.loyaltyPoints == null) {
            this.loyaltyPoints = 0;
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
        public Builder startDate(LocalDate startDate) { this.startDate = startDate; return this; }
        public Builder endDate(LocalDate endDate) { this.endDate = endDate; return this; }
        public Builder status(SubscriptionStatus status) { this.status = status; return this; }
        public Builder autoRenew(Boolean autoRenew) { this.autoRenew = autoRenew; return this; }
        public Builder loyaltyPoints(Integer loyaltyPoints) { this.loyaltyPoints = loyaltyPoints; return this; }

        public Subscription build() {
            return new Subscription(id, userId, userType, plan, monthlyFee, startDate, endDate, status, autoRenew, loyaltyPoints);
        }
    }
}
