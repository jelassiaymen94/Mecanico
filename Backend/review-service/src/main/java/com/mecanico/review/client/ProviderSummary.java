package com.mecanico.review.client;

public record ProviderSummary(
        Long id,
        Long userId,
        String name,
        String status
) {
}
