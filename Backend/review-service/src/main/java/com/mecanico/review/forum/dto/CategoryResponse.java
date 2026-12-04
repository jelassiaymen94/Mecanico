package com.mecanico.review.forum.dto;

import com.mecanico.review.forum.domain.ForumCategory;

public record CategoryResponse(
        String id,
        String slug,
        String name,
        String description,
        Integer position
) {
    public static CategoryResponse from(ForumCategory category) {
        return new CategoryResponse(
                category.getId(),
                category.getSlug(),
                category.getName(),
                category.getDescription(),
                category.getPosition()
        );
    }
}
