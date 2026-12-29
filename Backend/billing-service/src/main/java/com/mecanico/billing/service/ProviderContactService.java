package com.mecanico.billing.service;

import com.mecanico.billing.client.ProviderServiceClient;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;

/**
 * Resolves provider business names from provider-service protected by a Resilience4j CircuitBreaker.
 */
@Service
public class ProviderContactService {

    private static final Logger log = LoggerFactory.getLogger(ProviderContactService.class);
    private static final String FALLBACK_PROVIDER_NAME = "Garage Partenaire Mecanico";

    private final ProviderServiceClient providerServiceClient;

    public ProviderContactService(ProviderServiceClient providerServiceClient) {
        this.providerServiceClient = providerServiceClient;
    }

    @CircuitBreaker(name = "providerService", fallbackMethod = "getProviderNameFallback")
    public String getProviderName(Long providerId) {
        if (providerId == null) {
            return FALLBACK_PROVIDER_NAME;
        }
        ProviderServiceClient.ProviderSummaryDto provider = providerServiceClient.getProviderById(providerId);
        if (provider != null && provider.name() != null && !provider.name().isBlank()) {
            String name = fixMojibake(provider.name().trim());
            if (provider.city() != null && !provider.city().isBlank()) {
                return name + " — " + fixMojibake(provider.city().trim());
            }
            return name;
        }
        return resolveFallbackName(providerId);
    }

    /** Repairs UTF-8 bytes accidentally decoded as ISO-8859-1 (e.g. "DÃ©pannage" -> "Dépannage"). */
    public static String fixMojibake(String text) {
        if (text == null || (!text.contains("Ã") && !text.contains("Â"))) {
            return text;
        }
        try {
            return new String(text.getBytes(StandardCharsets.ISO_8859_1), StandardCharsets.UTF_8);
        } catch (Exception ignored) {
            return text;
        }
    }

    public String getProviderNameFallback(Long providerId, Throwable cause) {
        String fallback = resolveFallbackName(providerId);
        log.warn("CircuitBreaker fallback for provider-service (providerId={}): {}. Using fallback name '{}'",
                providerId, cause != null ? cause.getMessage() : "unknown", fallback);
        return fallback;
    }

    private String resolveFallbackName(Long providerId) {
        if (providerId == null) {
            return FALLBACK_PROVIDER_NAME;
        }
        return switch (providerId.intValue()) {
            case 101 -> "Garage Express Tunis — Charguia 2";
            case 102 -> "SOS Remorquage Ariana";
            default -> FALLBACK_PROVIDER_NAME;
        };
    }
}
