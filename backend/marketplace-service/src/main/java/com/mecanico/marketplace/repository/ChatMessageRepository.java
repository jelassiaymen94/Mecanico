package com.mecanico.marketplace.repository;

import com.mecanico.marketplace.entity.ChatMessage;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    Page<ChatMessage> findByConversation_Id(Long conversationId, Pageable pageable);
}
