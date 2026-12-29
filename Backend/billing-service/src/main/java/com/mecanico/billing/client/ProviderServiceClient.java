package com.mecanico.billing.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

/**
 * OpenFeign client for inter-service communication with provider-service.
 * Resolves the real garage/provider business name for invoices and credit notes.
 */
@FeignClient(name = "provider-service")
public interface ProviderServiceClient {

    @GetMapping("/api/providers/{id}")
    ProviderSummaryDto getProviderById(@PathVariable("id") Long id);

    record ProviderSummaryDto(
            Long id,
            String name,
            String type,
            String city
    ) {
    }
}
