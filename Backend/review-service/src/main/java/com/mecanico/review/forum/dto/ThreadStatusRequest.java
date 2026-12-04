package com.mecanico.review.forum.dto;

import com.mecanico.review.forum.domain.ThreadStatus;
import jakarta.validation.constraints.NotNull;

public record ThreadStatusRequest(
        @NotNull(message = "Le statut est obligatoire")
        ThreadStatus status
) {
}
