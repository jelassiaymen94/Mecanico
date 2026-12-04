package com.mecanico.review.forum.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateThreadRequest(
        @NotBlank(message = "La catégorie est obligatoire")
        String categoryId,

        @NotBlank(message = "Le titre est obligatoire")
        @Size(min = 3, max = 140, message = "Le titre doit contenir entre 3 et 140 caractères")
        String title,

        @NotBlank(message = "Le message est obligatoire")
        @Size(min = 5, max = 4000, message = "Le message doit contenir entre 5 et 4000 caractères")
        String body
) {
}
