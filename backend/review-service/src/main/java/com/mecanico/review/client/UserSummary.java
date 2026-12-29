package com.mecanico.review.client;

public record UserSummary(
        Long id,
        String fullName,
        String email,
        String role
) {
}
