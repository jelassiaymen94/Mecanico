package com.mecanico.marketplace.service;

import com.mecanico.marketplace.dto.ChatMessageRequest;
import com.mecanico.marketplace.dto.ChatMessageResponse;
import com.mecanico.marketplace.dto.ConversationCreateRequest;
import com.mecanico.marketplace.dto.ConversationResponse;
import com.mecanico.marketplace.entity.ChatMessage;
import com.mecanico.marketplace.entity.Conversation;
import com.mecanico.marketplace.entity.ItemCondition;
import com.mecanico.marketplace.entity.Listing;
import com.mecanico.marketplace.entity.ListingCategory;
import com.mecanico.marketplace.exception.ConflictException;
import com.mecanico.marketplace.exception.ForbiddenException;
import com.mecanico.marketplace.repository.ChatMessageRepository;
import com.mecanico.marketplace.repository.ConversationRepository;
import com.mecanico.marketplace.repository.ListingRepository;
import com.mecanico.marketplace.websocket.ChatBroadcaster;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ConversationServiceTest {

    @Mock
    private ConversationRepository conversationRepository;

    @Mock
    private ChatMessageRepository chatMessageRepository;

    @Mock
    private ListingRepository listingRepository;

    @Mock
    private ChatBroadcaster chatBroadcaster;

    private ConversationService conversationService;

    @BeforeEach
    void setUp() {
        conversationService = new ConversationService(
                conversationRepository,
                chatMessageRepository,
                listingRepository,
                chatBroadcaster
        );
    }

    @Test
    void createOrGetShouldCreateConversationForListingAndBuyer() {
        Listing listing = listing(3L, "seller@mecanico.tn");
        when(listingRepository.findById(3L)).thenReturn(Optional.of(listing));
        when(conversationRepository.findByListingIdAndBuyerId(3L, "buyer@mecanico.tn"))
                .thenReturn(Optional.empty());
        when(conversationRepository.save(any(Conversation.class))).thenAnswer(invocation -> {
            Conversation conversation = invocation.getArgument(0);
            ReflectionTestUtils.setField(conversation, "id", 11L);
            return conversation;
        });

        ConversationResponse response = conversationService.createOrGet(
                new ConversationCreateRequest(3L, "buyer@mecanico.tn")
        );

        assertThat(response.id()).isEqualTo(11L);
        assertThat(response.listingId()).isEqualTo(3L);
        assertThat(response.listingTitle()).isEqualTo("Engine");
        assertThat(response.sellerId()).isEqualTo("seller@mecanico.tn");
        assertThat(response.buyerId()).isEqualTo("buyer@mecanico.tn");
        verify(conversationRepository).save(any(Conversation.class));
    }

    @Test
    void createOrGetShouldReturnExistingConversation() {
        Listing listing = listing(3L, "seller@mecanico.tn");
        Conversation existing = conversation(7L, listing.getSellerId(), "buyer@mecanico.tn");
        when(listingRepository.findById(3L)).thenReturn(Optional.of(listing));
        when(conversationRepository.findByListingIdAndBuyerId(3L, "buyer@mecanico.tn"))
                .thenReturn(Optional.of(existing));

        ConversationResponse response = conversationService.createOrGet(
                new ConversationCreateRequest(3L, "buyer@mecanico.tn")
        );

        assertThat(response.id()).isEqualTo(7L);
        verify(conversationRepository, never()).save(any(Conversation.class));
    }

    @Test
    void createOrGetShouldRejectSellerContactingThemselves() {
        Listing listing = listing(3L, "seller@mecanico.tn");
        when(listingRepository.findById(3L)).thenReturn(Optional.of(listing));

        assertThatThrownBy(() -> conversationService.createOrGet(
                new ConversationCreateRequest(3L, "seller@mecanico.tn")
        ))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("own listing");
    }

    @Test
    void listForUserShouldReturnBuyerAndSellerConversations() {
        Conversation asBuyer = conversation(1L, "seller@mecanico.tn", "buyer@mecanico.tn");
        Conversation asSeller = conversation(2L, "buyer@mecanico.tn", "other@mecanico.tn");
        when(conversationRepository.findByBuyerIdOrSellerIdOrderByLastMessageAtDesc(
                "buyer@mecanico.tn", "buyer@mecanico.tn"
        )).thenReturn(List.of(asBuyer, asSeller));

        List<ConversationResponse> conversations = conversationService.listForUser("buyer@mecanico.tn");

        assertThat(conversations).extracting(ConversationResponse::id).containsExactly(1L, 2L);
    }

    @Test
    void sendMessageShouldPersistAndBroadcastForParticipant() {
        Conversation conversation = conversation(5L, "seller@mecanico.tn", "buyer@mecanico.tn");
        ReflectionTestUtils.setField(conversation, "id", 5L);
        when(conversationRepository.findById(5L)).thenReturn(Optional.of(conversation));
        when(chatMessageRepository.save(any(ChatMessage.class))).thenAnswer(invocation -> {
            ChatMessage message = invocation.getArgument(0);
            ReflectionTestUtils.setField(message, "id", 42L);
            return message;
        });
        when(conversationRepository.save(conversation)).thenReturn(conversation);

        ChatMessageResponse response = conversationService.sendMessage(
                5L,
                new ChatMessageRequest("buyer@mecanico.tn", "  Bonjour, la piece est disponible ?  ")
        );

        assertThat(response.id()).isEqualTo(42L);
        assertThat(response.conversationId()).isEqualTo(5L);
        assertThat(response.senderId()).isEqualTo("buyer@mecanico.tn");
        assertThat(response.content()).isEqualTo("Bonjour, la piece est disponible ?");
        assertThat(conversation.getLastMessage()).isEqualTo("Bonjour, la piece est disponible ?");
        verify(chatBroadcaster).broadcast(5L, response);
    }

    @Test
    void sendMessageShouldRejectNonParticipant() {
        Conversation conversation = conversation(5L, "seller@mecanico.tn", "buyer@mecanico.tn");
        when(conversationRepository.findById(5L)).thenReturn(Optional.of(conversation));

        assertThatThrownBy(() -> conversationService.sendMessage(
                5L,
                new ChatMessageRequest("intruder@mecanico.tn", "Hello")
        ))
                .isInstanceOf(ForbiddenException.class)
                .hasMessageContaining("not a participant");

        verify(chatMessageRepository, never()).save(any());
        verify(chatBroadcaster, never()).broadcast(any(), any());
    }

    private Listing listing(Long id, String sellerId) {
        Listing listing = new Listing(
                sellerId,
                "Engine",
                "Used engine in good condition",
                ListingCategory.ENGINE,
                "Renault",
                "Clio 3",
                ItemCondition.USED,
                new BigDecimal("1200.00"),
                2,
                "Tunis"
        );
        ReflectionTestUtils.setField(listing, "id", id);
        return listing;
    }

    private Conversation conversation(Long id, String sellerId, String buyerId) {
        Conversation conversation = new Conversation(3L, "Engine", sellerId, buyerId);
        ReflectionTestUtils.setField(conversation, "id", id);
        return conversation;
    }
}
