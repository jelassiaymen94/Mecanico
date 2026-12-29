package com.mecanico.marketplace.websocket;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mecanico.marketplace.dto.ChatMessageResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

import java.io.IOException;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Keeps track of the WebSocket sessions subscribed to each conversation and
 * broadcasts persisted chat messages to them. Kept separate from the handler and
 * the service to avoid a dependency cycle.
 */
@Component
public class ChatBroadcaster {

    private static final Logger log = LoggerFactory.getLogger(ChatBroadcaster.class);

    private final Map<Long, Set<WebSocketSession>> sessionsByConversation = new ConcurrentHashMap<>();
    private final ObjectMapper objectMapper;

    public ChatBroadcaster(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public void register(Long conversationId, WebSocketSession session) {
        sessionsByConversation
                .computeIfAbsent(conversationId, key -> ConcurrentHashMap.newKeySet())
                .add(session);
    }

    public void unregister(Long conversationId, WebSocketSession session) {
        Set<WebSocketSession> sessions = sessionsByConversation.get(conversationId);
        if (sessions == null) {
            return;
        }
        sessions.remove(session);
        if (sessions.isEmpty()) {
            sessionsByConversation.remove(conversationId, sessions);
        }
    }

    public void broadcast(Long conversationId, ChatMessageResponse message) {
        Set<WebSocketSession> sessions = sessionsByConversation.get(conversationId);
        if (sessions == null || sessions.isEmpty()) {
            return;
        }

        String payload;
        try {
            payload = objectMapper.writeValueAsString(message);
        } catch (JsonProcessingException exception) {
            log.warn("Could not serialize chat message {} for broadcast", message.id(), exception);
            return;
        }

        for (WebSocketSession session : sessions) {
            if (!session.isOpen()) {
                unregister(conversationId, session);
                continue;
            }
            try {
                synchronized (session) {
                    session.sendMessage(new TextMessage(payload));
                }
            } catch (IOException | RuntimeException exception) {
                log.debug("Removing broken chat session {} from conversation {}", session.getId(), conversationId);
                unregister(conversationId, session);
            }
        }
    }

    public int subscriberCount(Long conversationId) {
        Set<WebSocketSession> sessions = sessionsByConversation.get(conversationId);
        return sessions == null ? 0 : sessions.size();
    }
}
