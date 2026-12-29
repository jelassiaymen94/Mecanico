package com.mecanico.marketplace.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

@Entity
@Table(
        name = "conversation",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_conversation_listing_buyer",
                columnNames = {"listing_id", "buyer_id"}
        )
)
public class Conversation {

    private static final int PREVIEW_LENGTH = 255;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "listing_id", nullable = false)
    private Long listingId;

    @Column(name = "listing_title", nullable = false, length = 180)
    private String listingTitle;

    @Column(name = "seller_id", nullable = false, length = 64)
    private String sellerId;

    @Column(name = "buyer_id", nullable = false, length = 64)
    private String buyerId;

    @Column(name = "last_message", length = PREVIEW_LENGTH)
    private String lastMessage;

    @Column(name = "last_message_at", nullable = false)
    private Instant lastMessageAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected Conversation() {
    }

    public Conversation(Long listingId, String listingTitle, String sellerId, String buyerId) {
        this.listingId = listingId;
        this.listingTitle = listingTitle;
        this.sellerId = sellerId;
        this.buyerId = buyerId;
        this.lastMessageAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public Long getListingId() {
        return listingId;
    }

    public String getListingTitle() {
        return listingTitle;
    }

    public String getSellerId() {
        return sellerId;
    }

    public String getBuyerId() {
        return buyerId;
    }

    public String getLastMessage() {
        return lastMessage;
    }

    public Instant getLastMessageAt() {
        return lastMessageAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public boolean hasParticipant(String userId) {
        return sellerId.equals(userId) || buyerId.equals(userId);
    }

    public void updateLastMessage(String content, Instant sentAt) {
        this.lastMessage = content.length() > PREVIEW_LENGTH ? content.substring(0, PREVIEW_LENGTH) : content;
        this.lastMessageAt = sentAt;
    }
}
