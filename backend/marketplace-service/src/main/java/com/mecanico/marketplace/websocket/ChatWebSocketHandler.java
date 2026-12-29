package com.mecanico.marketplace.websocket;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mecanico.marketplace.dto.ChatMessageRequest;
import com.mecanico.marketplace.dto.ChatWebSocketMessage;
import com.mecanico.marketplace.exception.ConflictException;
import com.mecanico.marketplace.exception.ForbiddenException;
import com.mecanico.marketplace.exception.ResourceNotFoundException;
import com.mecanico.marketplace.service.ConversationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.MultiValueMap;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.util.UriComponentsBuilder;
import org.springframework.web.util.UriUtils;

import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * Raw WebSocket endpoint /ws/chat?conversationId=..&userId=..
 *
 * Handshake: the user must be a participant (buyer or seller) of the conversation.
 * Inbound JSON frames: {"conversationId": 1, "senderId": "user", "content": "hello"}.
 * Persisted messages are broadcast to every session of the conversation as ChatMessageResponse JSON.
 *
 * Note: the portal session is not yet bound to a Keycloak JWT (security phase 1 = permitAll),
 * so the identity travels as a query parameter. Security phase 2 will take it from the authenticated principal.
 */
@Component
public class ChatWebSocketHandler extends TextWebSocketHandler {

    private static final Logger log = LoggerFactory.getLogger(ChatWebSocketHandler.class);
    private static final String ATTR_CONVERSATION_ID = "conversationId";
    private static final String ATTR_USER_ID = "userId";
    private static final int MAX_CONTENT_LENGTH = 1000;

    private final ConversationService conversationService;
    private final ChatBroadcaster chatBroadcaster;
    private final ObjectMapper objectMapper;

    public ChatWebSocketHandler(
            ConversationService conversationService,
            ChatBroadcaster chatBroadcaster,
            ObjectMapper objectMapper
    ) {
        this.conversationService = conversationService;
        this.chatBroadcaster = chatBroadcaster;
        this.objectMapper = objectMapper;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws IOException {
        Map<String, String> params = queryParams(session.getUri());
        String rawConversationId = params.get("conversationId");
        String userId = params.get("userId");

        if (rawConversationId == null || rawConversationId.isBlank() || userId == null || userId.isBlank()) {
            closeWithPolicyViolation(session, "conversationId and userId query parameters are required");
            return;
        }

        Long conversationId;
        try {
            conversationId = Long.valueOf(rawConversationId);
        } catch (NumberFormatException exception) {
            closeWithPolicyViolation(session, "conversationId must be numeric");
            return;
        }

        try {
            conversationService.requireParticipantConversation(conversationId, userId.trim());
        } catch (ResourceNotFoundException | ForbiddenException exception) {
            closeWithPolicyViolation(session, exception.getMessage());
            return;
        }

        session.getAttributes().put(ATTR_CONVERSATION_ID, conversationId);
        session.getAttributes().put(ATTR_USER_ID, userId.trim());
        chatBroadcaster.register(conversationId, session);
        log.debug("WebSocket session {} joined conversation {} as {}", session.getId(), conversationId, userId);
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws IOException {
        Long conversationId = (Long) session.getAttributes().get(ATTR_CONVERSATION_ID);
        String userId = (String) session.getAttributes().get(ATTR_USER_ID);

        if (conversationId == null || userId == null) {
            sendError(session, "Session is not subscribed to a conversation");
            return;
        }

        ChatWebSocketMessage incoming;
        try {
            incoming = objectMapper.readValue(message.getPayload(), ChatWebSocketMessage.class);
        } catch (JsonProcessingException exception) {
            sendError(session, "Malformed JSON message");
            return;
        }

        if (incoming.conversationId() != null && !incoming.conversationId().equals(conversationId)) {
            sendError(session, "conversationId does not match the subscribed conversation");
            return;
        }
        if (incoming.senderId() != null && !incoming.senderId().trim().equals(userId)) {
            sendError(session, "senderId does not match the connected user");
            return;
        }

        String content = incoming.content() == null ? "" : incoming.content().trim();
        if (content.isEmpty() || content.length() > MAX_CONTENT_LENGTH) {
            sendError(session, "Message content must be between 1 and " + MAX_CONTENT_LENGTH + " characters");
            return;
        }

        try {
            conversationService.sendMessage(conversationId, new ChatMessageRequest(userId, content));
        } catch (ResourceNotFoundException | ForbiddenException | ConflictException exception) {
            sendError(session, exception.getMessage());
        } catch (RuntimeException exception) {
            log.error("Unexpected error while handling chat message for conversation {}", conversationId, exception);
            sendError(session, "Unexpected server error");
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        cleanup(session);
    }

    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) {
        log.debug("Chat WebSocket transport error on session {}: {}", session.getId(), exception.getMessage());
        cleanup(session);
    }

    private void cleanup(WebSocketSession session) {
        Object conversationId = session.getAttributes().remove(ATTR_CONVERSATION_ID);
        session.getAttributes().remove(ATTR_USER_ID);
        if (conversationId instanceof Long id) {
            chatBroadcaster.unregister(id, session);
        }
    }

    private void closeWithPolicyViolation(WebSocketSession session, String reason) throws IOException {
        String safeReason = reason == null ? "Subscription rejected" : reason;
        if (safeReason.length() > 100) {
            safeReason = safeReason.substring(0, 100);
        }
        session.close(new CloseStatus(CloseStatus.POLICY_VIOLATION.getCode(), safeReason));
    }

    private void sendError(WebSocketSession session, String errorMessage) throws IOException {
        if (!session.isOpen()) {
            return;
        }
        String payload = objectMapper.writeValueAsString(Map.of(
                "type", "error",
                "message", errorMessage == null ? "Unexpected error" : errorMessage
        ));
        synchronized (session) {
            session.sendMessage(new TextMessage(payload));
        }
    }

    private Map<String, String> queryParams(URI uri) {
        Map<String, String> result = new HashMap<>();
        if (uri == null) {
            return result;
        }
        MultiValueMap<String, String> params = UriComponentsBuilder.fromUri(uri).build().getQueryParams();
        params.forEach((key, values) -> {
            if (values != null && !values.isEmpty()) {
                result.put(key, UriUtils.decode(values.get(0), StandardCharsets.UTF_8));
            }
        });
        return result;
    }
}
