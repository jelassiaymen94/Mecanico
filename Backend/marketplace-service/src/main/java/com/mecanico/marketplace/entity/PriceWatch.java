package com.mecanico.marketplace.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * A user following the price of a listing, optionally with a target price.
 */
@Entity
@Table(
        name = "price_watch",
        uniqueConstraints = @UniqueConstraint(name = "uk_price_watch_user_listing", columnNames = {"user_id", "listing_id"})
)
public class PriceWatch {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, length = 64)
    private String userId;

    @Column(name = "listing_id", nullable = false)
    private Long listingId;

    @Column(name = "target_price", precision = 10, scale = 2)
    private BigDecimal targetPrice;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected PriceWatch() {
    }

    public PriceWatch(String userId, Long listingId, BigDecimal targetPrice) {
        this.userId = userId;
        this.listingId = listingId;
        this.targetPrice = targetPrice;
    }

    public Long getId() {
        return id;
    }

    public String getUserId() {
        return userId;
    }

    public Long getListingId() {
        return listingId;
    }

    public BigDecimal getTargetPrice() {
        return targetPrice;
    }

    public void setTargetPrice(BigDecimal targetPrice) {
        this.targetPrice = targetPrice;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
