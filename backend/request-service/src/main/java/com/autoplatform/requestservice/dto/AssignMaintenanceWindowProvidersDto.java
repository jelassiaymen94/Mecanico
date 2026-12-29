package com.autoplatform.requestservice.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import java.util.List;

public record AssignMaintenanceWindowProvidersDto(
        @NotEmpty List<@Valid MaintenanceWindowRequestAssignmentDto> assignments) {
}
