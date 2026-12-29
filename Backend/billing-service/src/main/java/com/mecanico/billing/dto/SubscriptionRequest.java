package com.mecanico.billing.dto;

import com.mecanico.billing.entity.PlanType;
import com.mecanico.billing.entity.UserType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;

public class SubscriptionRequest {

    @NotNull(message = "Le userId est obligatoire")
    private Long userId;

    private UserType userType; // default CLIENT

    @NotNull(message = "Le type d'abonnement est obligatoire")
    private PlanType plan;

    private BigDecimal monthlyFee;

    private Boolean autoRenew;

    @PositiveOrZero(message = "Les points à utiliser doivent être positifs ou nuls")
    private Integer redeemPoints;

    /** EDINAR, ZITOUNA, BH, BNA, VISA_MASTERCARD, or ADMIN_OVERRIDE */
    private String paymentMethod;

    /** Last 4 digits only — never send or store full card numbers or CVV */
    private String cardLast4;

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

    public Integer getRedeemPoints() { return redeemPoints; }
    public void setRedeemPoints(Integer redeemPoints) { this.redeemPoints = redeemPoints; }

    public String getPaymentMethod() { return paymentMethod; }
    public void setPaymentMethod(String paymentMethod) { this.paymentMethod = paymentMethod; }

    public String getCardLast4() { return cardLast4; }
    public void setCardLast4(String cardLast4) { this.cardLast4 = cardLast4; }
}
