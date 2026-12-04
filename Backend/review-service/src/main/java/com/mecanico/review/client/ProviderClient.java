package com.mecanico.review.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.List;

/**
 * Catalogue lookup on MS4 Provider Service.
 * Only instantiated when mecanico.integrations.enabled=true.
 */
@FeignClient(name = "mecanico-provider-service", url = "${mecanico.integrations.provider-service-url:}")
public interface ProviderClient {

    @GetMapping("/api/providers/{id}")
    ProviderSummary getProvider(@PathVariable("id") Long id);

    @GetMapping("/api/providers")
    List<ProviderSummary> findByUserId(@RequestParam("userId") Long userId);
}
