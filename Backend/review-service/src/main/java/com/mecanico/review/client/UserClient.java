package com.mecanico.review.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

/**
 * Internal lookup on the Users service (Mecanico-Users repository, port 8083).
 * Only instantiated when mecanico.integrations.enabled=true.
 */
@FeignClient(name = "mecanico-user-service", url = "${mecanico.integrations.user-service-url:}")
public interface UserClient {

    @GetMapping("/api/internal/users/{id}")
    UserSummary getUser(@PathVariable("id") Long id);
}
