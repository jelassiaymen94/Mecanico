package com.autoplatform.requestservice.dto;

import com.autoplatform.requestservice.entity.RequestCategory;
import com.autoplatform.requestservice.entity.RequestPriority;
import com.autoplatform.requestservice.entity.RequestStatus;
import java.time.LocalDateTime;

public record RequestSummaryDto(
        Long id,
        String customerId,
        Long vehicleId,
        Long providerId,
        Long partId,
        String title,
        String description,
        RequestCategory category,
        RequestStatus status,
        RequestPriority priority,
        String city,
        String address,
        LocalDateTime scheduledAt,
        Long maintenanceWindowId,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {
}
