package com.autoplatform.requestservice.dto;

import com.autoplatform.requestservice.entity.MaintenanceWindowStatus;
import jakarta.validation.constraints.NotNull;

public record ChangeMaintenanceWindowStatusDto(@NotNull MaintenanceWindowStatus status) {
}
