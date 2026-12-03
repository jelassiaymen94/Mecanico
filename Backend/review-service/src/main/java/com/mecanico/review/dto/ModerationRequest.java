package com.mecanico.review.dto;

import com.mecanico.review.domain.ReviewStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ModerationRequest(
        @NotNull(message = "status is required")
        ReviewStatus status,

        @Size(max = 500, message = "comment must not exceed 500 characters")
        String comment
) {
}
