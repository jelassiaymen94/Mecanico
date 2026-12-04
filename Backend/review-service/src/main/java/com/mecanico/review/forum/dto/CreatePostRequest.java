package com.mecanico.review.forum.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreatePostRequest(
        @NotBlank(message = "La réponse est obligatoire")
        @Size(min = 1, max = 4000, message = "La réponse doit contenir au maximum 4000 caractères")
        String body
) {
}
