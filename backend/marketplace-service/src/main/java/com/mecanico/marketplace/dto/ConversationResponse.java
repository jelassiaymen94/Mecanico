package com.mecanico.marketplace.dto;

import com.mecanico.marketplace.entity.Conversation;

import java.time.Instant;

public record ConversationResponse(
        Long id,
        Long listingId,
        String listingTitle,
        String sellerId,
        String buyerId,
        String lastMessage,
        Instant lastMessageAt,
        Instant createdAt
) {
    public static ConversationResponse from(Conversation conversation) {
        return new ConversationResponse(
                conversation.getId(),
                conversation.getListingId(),
                conversation.getListingTitle(),
                conversation.getSellerId(),
                conversation.getBuyerId(),
                conversation.getLastMessage(),
                conversation.getLastMessageAt(),
                conversation.getCreatedAt()
        );
    }
}
