package com.autoplatform.requestservice.dto;

import com.autoplatform.requestservice.entity.MaintenanceWindowStatus;
import java.time.LocalDateTime;
import java.util.List;

public record MaintenanceWindowDto(
        Long id,
        String customerId,
        String title,
        String location,
        int maxVehicles,
        String notes,
        LocalDateTime startsAt,
        LocalDateTime endsAt,
        MaintenanceWindowStatus status,
        List<Long> requestIds,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {
}
