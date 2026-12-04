package com.mecanico.review.forum.dto;

import com.mecanico.review.forum.domain.PostStatus;
import jakarta.validation.constraints.NotNull;

public record PostStatusRequest(
        @NotNull(message = "Le statut est obligatoire")
        PostStatus status
) {
}
