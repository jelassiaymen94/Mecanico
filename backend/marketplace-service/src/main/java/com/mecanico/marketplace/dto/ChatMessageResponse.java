package com.mecanico.marketplace.dto;

import com.mecanico.marketplace.entity.ChatMessage;

import java.time.Instant;

public record ChatMessageResponse(
        Long id,
        Long conversationId,
        String senderId,
        String content,
        Instant sentAt
) {
    public static ChatMessageResponse from(ChatMessage message) {
        return new ChatMessageResponse(
                message.getId(),
                message.getConversation().getId(),
                message.getSenderId(),
                message.getContent(),
                message.getSentAt()
        );
    }
}
