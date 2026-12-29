package com.autoplatform.requestservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Min;
import java.time.LocalDateTime;
import java.util.List;

public record CreateMaintenanceWindowDto(
        @NotBlank String customerId,
        @NotBlank String title,
        @NotBlank String location,
        @Min(1) int maxVehicles,
        String notes,
        @NotNull LocalDateTime startsAt,
        @NotNull LocalDateTime endsAt,
        @NotEmpty List<@NotNull Long> requestIds) {
}
