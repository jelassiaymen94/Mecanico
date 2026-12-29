package com.autoplatform.requestservice.dto;

import com.autoplatform.requestservice.entity.RequestStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ChangeStatusDto(
        @NotNull RequestStatus newStatus,
        @Size(max = 255) String changedBy,
        @Size(max = 1000) String comment) {
}
