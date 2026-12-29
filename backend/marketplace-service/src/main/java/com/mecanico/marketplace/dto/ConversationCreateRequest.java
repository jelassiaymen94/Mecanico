package com.mecanico.marketplace.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ConversationCreateRequest(
        @NotNull Long listingId,
        @NotBlank @Size(max = 64) String buyerId
) {
}
