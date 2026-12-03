package com.mecanico.review.dto;

import java.util.Map;

public record ReviewStatsResponse(
        long total,
        Map<String, Long> byStatus,
        double averageStars
) {
}
