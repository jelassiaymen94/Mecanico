package com.mecanico.marketplace.dto;

/**
 * JSON payload exchanged over the raw WebSocket (/ws/chat).
 * Inbound frames carry conversationId, senderId and content; the server validates
 * conversationId and senderId against the subscription made at handshake time.
 */
public record ChatWebSocketMessage(
        Long conversationId,
        String senderId,
        String content
) {
}
