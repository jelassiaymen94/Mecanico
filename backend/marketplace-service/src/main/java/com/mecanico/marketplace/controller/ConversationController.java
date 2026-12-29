package com.mecanico.marketplace.controller;

import com.mecanico.marketplace.dto.ChatMessageRequest;
import com.mecanico.marketplace.dto.ChatMessageResponse;
import com.mecanico.marketplace.dto.ConversationCreateRequest;
import com.mecanico.marketplace.dto.ConversationResponse;
import com.mecanico.marketplace.dto.PageResponse;
import com.mecanico.marketplace.service.ConversationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/conversations")
@Tag(name = "Conversations", description = "Buyer/seller chat: conversations and messages (REST history, WebSocket live delivery)")
@Validated
public class ConversationController {

    private final ConversationService conversationService;

    public ConversationController(ConversationService conversationService) {
        this.conversationService = conversationService;
    }

    @PostMapping
    @ApiResponse(responseCode = "201", description = "Conversation created or already existing for this listing and buyer")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Start (or reopen) a conversation between a buyer and a listing seller")
    public ConversationResponse createOrGet(@Valid @RequestBody ConversationCreateRequest request) {
        return conversationService.createOrGet(request);
    }

    @GetMapping
    @ApiResponse(responseCode = "200", description = "Conversations where the user is buyer or seller")
    @Operation(summary = "List the conversations of a user")
    public List<ConversationResponse> listForUser(
            @RequestParam @NotBlank @Size(max = 64) String userId
    ) {
        return conversationService.listForUser(userId);
    }

    @GetMapping("/{id}")
    @ApiResponse(responseCode = "200", description = "Successful retrieval")
    @ApiResponse(responseCode = "404", description = "Conversation not found")
    @Operation(summary = "Get a conversation by id")
    public ConversationResponse get(@PathVariable Long id) {
        return conversationService.get(id);
    }

    @GetMapping("/{id}/messages")
    @ApiResponse(responseCode = "200", description = "Paginated message history")
    @ApiResponse(responseCode = "404", description = "Conversation not found")
    @Operation(summary = "List the message history of a conversation")
    public PageResponse<ChatMessageResponse> listMessages(
            @PathVariable Long id,
            @ParameterObject @PageableDefault(size = 50, sort = "sentAt", direction = Sort.Direction.ASC) Pageable pageable
    ) {
        return conversationService.listMessages(id, pageable);
    }

    @PostMapping("/{id}/messages")
    @ApiResponse(responseCode = "201", description = "Message persisted and broadcast to WebSocket subscribers")
    @ApiResponse(responseCode = "403", description = "Sender is not a participant of the conversation")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Send a message (REST fallback; also broadcast on /ws/chat)")
    public ChatMessageResponse sendMessage(
            @PathVariable Long id,
            @Valid @RequestBody ChatMessageRequest request
    ) {
        return conversationService.sendMessage(id, request);
    }
}
