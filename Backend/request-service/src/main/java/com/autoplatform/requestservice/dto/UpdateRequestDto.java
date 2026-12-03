package com.autoplatform.requestservice.dto;

import com.autoplatform.requestservice.entity.RequestCategory;
import com.autoplatform.requestservice.entity.RequestPriority;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

public record UpdateRequestDto(
        @Size(min = 1) String title,
        @Size(max = 1000) String description,
        RequestCategory category,
        RequestPriority priority,
        String city,
        String address,
        LocalDateTime scheduledAt) {
}
