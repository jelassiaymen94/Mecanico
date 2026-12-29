package com.autoplatform.requestservice.dto;

public record MaintenanceWindowSuggestionDto(
        MaintenanceWindowDto window,
        int remainingVehicleSlots,
        String reason) {
}
