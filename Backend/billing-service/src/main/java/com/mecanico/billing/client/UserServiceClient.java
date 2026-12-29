package com.mecanico.billing.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

/**
 * OpenFeign client for inter-service communication with MS1 (mecanico-user-service).
 * Resolves the driver's real email address using user-service's internal read-only endpoint.
 */
@FeignClient(name = "mecanico-user-service")
public interface UserServiceClient {

    @GetMapping("/api/internal/users/{id}")
    InternalUserDto getUserById(@PathVariable("id") Long id);

    record InternalUserDto(
            Long id,
            String email,
            String fullName,
            String role,
            String status
    ) {
    }
}
