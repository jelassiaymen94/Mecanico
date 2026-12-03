package com.mecanico.billing.dto;

import com.mecanico.billing.entity.PlanType;
import com.mecanico.billing.entity.UserType;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public class SubscriptionRequest {

    @NotNull(message = "Le userId est obligatoire")
    private Long userId;

    private UserType userType; // default CLIENT

    @NotNull(message = "Le type d'abonnement est obligatoire")
    private PlanType plan;

    private BigDecimal monthlyFee;

    private Boolean autoRenew;

    public SubscriptionRequest() {}

    public SubscriptionRequest(Long userId, UserType userType, PlanType plan, BigDecimal monthlyFee, Boolean autoRenew) {
        this.userId = userId;
        this.userType = userType;
        this.plan = plan;
        this.monthlyFee = monthlyFee;
        this.autoRenew = autoRenew;
    }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public UserType getUserType() { return userType; }
    public void setUserType(UserType userType) { this.userType = userType; }

    public PlanType getPlan() { return plan; }
    public void setPlan(PlanType plan) { this.plan = plan; }

    public BigDecimal getMonthlyFee() { return monthlyFee; }
    public void setMonthlyFee(BigDecimal monthlyFee) { this.monthlyFee = monthlyFee; }

    public Boolean getAutoRenew() { return autoRenew; }
    public void setAutoRenew(Boolean autoRenew) { this.autoRenew = autoRenew; }
}
