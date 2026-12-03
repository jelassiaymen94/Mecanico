package com.mecanico.marketplace.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.EnumSet;
import java.util.Set;

/**
 * Per-user notification settings. A user without a stored row gets {@link #defaultsFor(String)}.
 */
@Entity
@Table(name = "notification_preference")
public class NotificationPreference {

    public static final BigDecimal DEFAULT_MIN_CHANGE_PERCENT = new BigDecimal("5.00");

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, unique = true, length = 64)
    private String userId;

    @Column(nullable = false)
    private boolean enabled = true;

    @Column(name = "price_drop_alerts", nullable = false)
    private boolean priceDropAlerts = true;

    @Column(name = "price_increase_alerts", nullable = false)
    private boolean priceIncreaseAlerts = false;

    @Column(name = "min_change_percent", nullable = false, precision = 5, scale = 2)
    private BigDecimal minChangePercent = DEFAULT_MIN_CHANGE_PERCENT;

    @Column(name = "in_app_enabled", nullable = false)
    private boolean inAppEnabled = true;

    @Column(name = "email_enabled", nullable = false)
    private boolean emailEnabled = false;

    @Column(length = 180)
    private String email;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected NotificationPreference() {
    }

    public NotificationPreference(String userId) {
        this.userId = userId;
    }

    public static NotificationPreference defaultsFor(String userId) {
        return new NotificationPreference(userId);
    }

    /** Channels the user wants alerts delivered on. */
    public Set<AlertChannel> activeChannels() {
        Set<AlertChannel> channels = EnumSet.noneOf(AlertChannel.class);
        if (inAppEnabled) {
            channels.add(AlertChannel.IN_APP);
        }
        if (emailEnabled) {
            channels.add(AlertChannel.EMAIL);
        }
        return channels;
    }

    public Long getId() {
        return id;
    }

    public String getUserId() {
        return userId;
    }

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public boolean isPriceDropAlerts() {
        return priceDropAlerts;
    }

    public void setPriceDropAlerts(boolean priceDropAlerts) {
        this.priceDropAlerts = priceDropAlerts;
    }

    public boolean isPriceIncreaseAlerts() {
        return priceIncreaseAlerts;
    }

    public void setPriceIncreaseAlerts(boolean priceIncreaseAlerts) {
        this.priceIncreaseAlerts = priceIncreaseAlerts;
    }

    public BigDecimal getMinChangePercent() {
        return minChangePercent;
    }

    public void setMinChangePercent(BigDecimal minChangePercent) {
        this.minChangePercent = minChangePercent;
    }

    public boolean isInAppEnabled() {
        return inAppEnabled;
    }

    public void setInAppEnabled(boolean inAppEnabled) {
        this.inAppEnabled = inAppEnabled;
    }

    public boolean isEmailEnabled() {
        return emailEnabled;
    }

    public void setEmailEnabled(boolean emailEnabled) {
        this.emailEnabled = emailEnabled;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
