package com.mecanico.marketplace.dto;

import java.math.BigDecimal;

public record TransactionHistoryResponse(
        PageResponse<OrderResponse> transactions,
        long totalTransactions,
        BigDecimal totalSpent
) {
}
