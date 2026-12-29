package com.mecanico.marketplace.websocket;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mecanico.marketplace.dto.ChatMessageRequest;
import com.mecanico.marketplace.exception.ResourceNotFoundException;
import com.mecanico.marketplace.service.ConversationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

import java.net.URI;
import java.util.HashMap;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ChatWebSocketHandlerTest {

    @Mock
    private ConversationService conversationService;

    @Mock
    private ChatBroadcaster chatBroadcaster;

    @Mock
    private WebSocketSession session;

    private ChatWebSocketHandler handler;

    @BeforeEach
    void setUp() {
        handler = new ChatWebSocketHandler(conversationService, chatBroadcaster, new ObjectMapper());
        lenient().when(session.getId()).thenReturn("session-1");
        lenient().when(session.getAttributes()).thenReturn(new HashMap<>());
    }

    @Test
    void connectionShouldRegisterParticipantSession() throws Exception {
        when(session.getUri()).thenReturn(URI.create(
                "ws://localhost:8085/ws/chat?conversationId=5&userId=buyer%40mecanico.tn"
        ));

        handler.afterConnectionEstablished(session);

        verify(conversationService).requireParticipantConversation(5L, "buyer@mecanico.tn");
        verify(chatBroadcaster).register(5L, session);
        assertThat(session.getAttributes()).containsEntry("conversationId", 5L)
                .containsEntry("userId", "buyer@mecanico.tn");
    }

    @Test
    void connectionShouldCloseWhenUserIsNotParticipant() throws Exception {
        when(session.getUri()).thenReturn(URI.create(
                "ws://localhost:8085/ws/chat?conversationId=5&userId=intruder"
        ));
        when(conversationService.requireParticipantConversation(5L, "intruder"))
                .thenThrow(new ResourceNotFoundException("Conversation 5 not found"));

        handler.afterConnectionEstablished(session);

        verify(session).close(any(CloseStatus.class));
        verify(chatBroadcaster, never()).register(eq(5L), any());
    }

    @Test
    void textMessageShouldBeDelegatedToServiceWithConnectedUser() throws Exception {
        subscribeAs("buyer@mecanico.tn");

        handler.handleTextMessage(session, new TextMessage(
                "{\"conversationId\":5,\"senderId\":\"buyer@mecanico.tn\",\"content\":\"Bonjour\"}"
        ));

        ArgumentCaptor<ChatMessageRequest> captor = ArgumentCaptor.forClass(ChatMessageRequest.class);
        verify(conversationService).sendMessage(eq(5L), captor.capture());
        assertThat(captor.getValue().senderId()).isEqualTo("buyer@mecanico.tn");
        assertThat(captor.getValue().content()).isEqualTo("Bonjour");
    }

    @Test
    void textMessageShouldRejectSpoofedSender() throws Exception {
        subscribeAs("buyer@mecanico.tn");
        when(session.isOpen()).thenReturn(true);

        handler.handleTextMessage(session, new TextMessage(
                "{\"conversationId\":5,\"senderId\":\"seller@mecanico.tn\",\"content\":\"Bonjour\"}"
        ));

        verify(conversationService, never()).sendMessage(any(), any());
        ArgumentCaptor<TextMessage> captor = ArgumentCaptor.forClass(TextMessage.class);
        verify(session).sendMessage(captor.capture());
        assertThat(captor.getValue().getPayload()).contains("\"type\":\"error\"");
    }

    @Test
    void textMessageShouldRejectBlankContent() throws Exception {
        subscribeAs("buyer@mecanico.tn");
        when(session.isOpen()).thenReturn(true);

        handler.handleTextMessage(session, new TextMessage(
                "{\"conversationId\":5,\"senderId\":\"buyer@mecanico.tn\",\"content\":\"   \"}"
        ));

        verify(conversationService, never()).sendMessage(any(), any());
        verify(session).sendMessage(any(TextMessage.class));
    }

    private void subscribeAs(String userId) throws Exception {
        when(session.getUri()).thenReturn(URI.create(
                "ws://localhost:8085/ws/chat?conversationId=5&userId=" + userId
        ));
        handler.afterConnectionEstablished(session);
    }
}
