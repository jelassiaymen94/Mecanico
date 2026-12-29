package com.autoplatform.requestservice.dto;

import com.autoplatform.requestservice.entity.RequestCategory;
import com.autoplatform.requestservice.entity.RequestPriority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

public record CreateRequestDto(
        @NotBlank String customerId,
        @NotNull Long vehicleId,
        Long providerId,
        Long partId,
        @NotBlank String title,
        @Size(max = 1000) String description,
        @NotNull RequestCategory category,
        RequestPriority priority,
        String city,
        String address,
        LocalDateTime scheduledAt) {
}
