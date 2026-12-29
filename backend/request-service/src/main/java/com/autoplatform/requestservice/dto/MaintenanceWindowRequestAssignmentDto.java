package com.autoplatform.requestservice.dto;

import jakarta.validation.constraints.NotNull;

public record MaintenanceWindowRequestAssignmentDto(
        @NotNull Long requestId,
        @NotNull Long providerId) {
}
