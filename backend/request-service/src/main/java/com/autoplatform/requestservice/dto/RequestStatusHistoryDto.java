package com.autoplatform.requestservice.dto;

import com.autoplatform.requestservice.entity.RequestStatus;
import java.time.LocalDateTime;

public record RequestStatusHistoryDto(
        Long id,
        RequestStatus oldStatus,
        RequestStatus newStatus,
        String changedBy,
        LocalDateTime changedAt,
        String comment) {
}
