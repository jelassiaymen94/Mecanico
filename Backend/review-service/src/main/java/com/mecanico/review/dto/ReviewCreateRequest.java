package com.mecanico.review.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ReviewCreateRequest(
        @NotNull(message = "requestId is required")
        Long requestId,

        @NotNull(message = "stars is required")
        @Min(value = 1, message = "stars must be between 1 and 5")
        @Max(value = 5, message = "stars must be between 1 and 5")
        Integer stars,

        @Size(max = 1000, message = "comment must not exceed 1000 characters")
        String comment
) {
}
