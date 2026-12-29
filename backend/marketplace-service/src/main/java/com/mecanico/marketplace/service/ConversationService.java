package com.mecanico.marketplace.service;

import com.mecanico.marketplace.dto.ChatMessageRequest;
import com.mecanico.marketplace.dto.ChatMessageResponse;
import com.mecanico.marketplace.dto.ConversationCreateRequest;
import com.mecanico.marketplace.dto.ConversationResponse;
import com.mecanico.marketplace.dto.PageResponse;
import com.mecanico.marketplace.entity.ChatMessage;
import com.mecanico.marketplace.entity.Conversation;
import com.mecanico.marketplace.entity.Listing;
import com.mecanico.marketplace.exception.ConflictException;
import com.mecanico.marketplace.exception.ForbiddenException;
import com.mecanico.marketplace.exception.ResourceNotFoundException;
import com.mecanico.marketplace.repository.ChatMessageRepository;
import com.mecanico.marketplace.repository.ConversationRepository;
import com.mecanico.marketplace.repository.ListingRepository;
import com.mecanico.marketplace.websocket.ChatBroadcaster;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.List;

@Service
@Transactional
public class ConversationService {

    private final ConversationRepository conversationRepository;
    private final ChatMessageRepository chatMessageRepository;
    private final ListingRepository listingRepository;
    private final ChatBroadcaster chatBroadcaster;

    public ConversationService(
            ConversationRepository conversationRepository,
            ChatMessageRepository chatMessageRepository,
            ListingRepository listingRepository,
            ChatBroadcaster chatBroadcaster
    ) {
        this.conversationRepository = conversationRepository;
        this.chatMessageRepository = chatMessageRepository;
        this.listingRepository = listingRepository;
        this.chatBroadcaster = chatBroadcaster;
    }

    public ConversationResponse createOrGet(ConversationCreateRequest request) {
        String buyerId = request.buyerId().trim();
        Listing listing = listingRepository.findById(request.listingId())
                .orElseThrow(() -> new ResourceNotFoundException("Listing " + request.listingId() + " not found"));

        if (listing.getSellerId().equals(buyerId)) {
            throw new ConflictException("Seller cannot start a conversation on their own listing");
        }

        Conversation conversation = conversationRepository
                .findByListingIdAndBuyerId(listing.getId(), buyerId)
                .orElseGet(() -> conversationRepository.save(new Conversation(
                        listing.getId(),
                        listing.getTitle(),
                        listing.getSellerId(),
                        buyerId
                )));
        return ConversationResponse.from(conversation);
    }

    @Transactional(readOnly = true)
    public List<ConversationResponse> listForUser(String userId) {
        String participant = userId.trim();
        return conversationRepository
                .findByBuyerIdOrSellerIdOrderByLastMessageAtDesc(participant, participant)
                .stream()
                .map(ConversationResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public ConversationResponse get(Long id) {
        return ConversationResponse.from(findConversation(id));
    }

    @Transactional(readOnly = true)
    public PageResponse<ChatMessageResponse> listMessages(Long conversationId, Pageable pageable) {
        Conversation conversation = findConversation(conversationId);
        Page<ChatMessage> page = chatMessageRepository.findByConversation_Id(conversation.getId(), pageable);
        return PageResponse.from(page.map(ChatMessageResponse::from));
    }

    public ChatMessageResponse sendMessage(Long conversationId, ChatMessageRequest request) {
        Conversation conversation = findConversation(conversationId);
        String senderId = request.senderId().trim();
        requireParticipant(conversation, senderId);

        String content = request.content().trim();
        ChatMessage message = chatMessageRepository.save(new ChatMessage(conversation, senderId, content));
        conversation.updateLastMessage(content, message.getSentAt());
        conversationRepository.save(conversation);

        ChatMessageResponse response = ChatMessageResponse.from(message);
        broadcastAfterCommit(conversationId, response);
        return response;
    }

    /**
     * Only notify WebSocket subscribers once the message is really committed,
     * so a rolled-back transaction never leaks a message that was never stored.
     */
    private void broadcastAfterCommit(Long conversationId, ChatMessageResponse response) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    chatBroadcaster.broadcast(conversationId, response);
                }
            });
        } else {
            chatBroadcaster.broadcast(conversationId, response);
        }
    }

    /**
     * Validates that the given user belongs to the conversation.
     * Used by the WebSocket handler when a session subscribes to a conversation.
     */
    @Transactional(readOnly = true)
    public Conversation requireParticipantConversation(Long conversationId, String userId) {
        Conversation conversation = findConversation(conversationId);
        requireParticipant(conversation, userId.trim());
        return conversation;
    }

    private Conversation findConversation(Long id) {
        return conversationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation " + id + " not found"));
    }

    private void requireParticipant(Conversation conversation, String userId) {
        if (!conversation.hasParticipant(userId)) {
            throw new ForbiddenException("User " + userId + " is not a participant of conversation " + conversation.getId());
        }
    }
}
