package com.mecanico.marketplace.repository;

import com.mecanico.marketplace.entity.Conversation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ConversationRepository extends JpaRepository<Conversation, Long> {

    Optional<Conversation> findByListingIdAndBuyerId(Long listingId, String buyerId);

    List<Conversation> findByBuyerIdOrSellerIdOrderByLastMessageAtDesc(String buyerId, String sellerId);
}
