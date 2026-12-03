package com.mecanico.dispatch.dto;

import jakarta.validation.constraints.NotNull;

public record AssignmentRequest(
        @NotNull Long providerId
) {
}
