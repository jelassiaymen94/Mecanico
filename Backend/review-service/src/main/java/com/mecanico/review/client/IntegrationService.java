package com.mecanico.review.client;

import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

/**
 * Thin resilience layer around the optional Feign clients.
 * When integrations are disabled (default) every lookup degrades gracefully:
 * MS5 keeps working standalone, which is required until MS2/MS4 exist.
 */
@Service
public class IntegrationService {

    private static final Logger log = LoggerFactory.getLogger(IntegrationService.class);

    private final ObjectProvider<UserClient> userClientProvider;
    private final ObjectProvider<ProviderClient> providerClientProvider;
    private final boolean enabled;

    public IntegrationService(
            ObjectProvider<UserClient> userClientProvider,
            ObjectProvider<ProviderClient> providerClientProvider,
            @Value("${mecanico.integrations.enabled:false}") boolean enabled) {
        this.userClientProvider = userClientProvider;
        this.providerClientProvider = providerClientProvider;
        this.enabled = enabled;
    }

    @CircuitBreaker(name = "users", fallbackMethod = "findUserFallback")
    public Optional<UserSummary> findUser(Long userId) {
        UserClient client = enabled ? userClientProvider.getIfAvailable() : null;
        if (client == null) {
            return Optional.empty();
        }
        return Optional.ofNullable(client.getUser(userId));
    }

    @CircuitBreaker(name = "providers", fallbackMethod = "findProviderFallback")
    public Optional<ProviderSummary> findProvider(Long providerId) {
        ProviderClient client = enabled ? providerClientProvider.getIfAvailable() : null;
        if (client == null) {
            return Optional.empty();
        }
        return Optional.ofNullable(client.getProvider(providerId));
    }

    @CircuitBreaker(name = "providers", fallbackMethod = "findProviderByUserFallback")
    public List<ProviderSummary> findProvidersByUser(Long userId) {
        ProviderClient client = enabled ? providerClientProvider.getIfAvailable() : null;
        if (client == null) {
            return List.of();
        }
        return client.findByUserId(userId);
    }

    /** Resolves the MS4 provider id attached to a provider user; falls back to the user id in demo mode. */
    public Long resolveProviderId(Long userId) {
        return findProvidersByUser(userId).stream()
                .findFirst()
                .map(ProviderSummary::id)
                .orElse(userId);
    }

    /**
     * A provider may answer reviews of the provider entity they own.
     * Without MS4 the provider id is assumed to equal the user id (demo mode).
     */
    public boolean providerOwns(Long providerId, Long userId) {
        Optional<ProviderSummary> provider = findProvider(providerId);
        if (provider.isEmpty()) {
            return providerId.equals(userId);
        }
        return userId.equals(provider.get().userId()) || providerId.equals(userId);
    }

    public Optional<UserSummary> findUserFallback(Long userId, Throwable throwable) {
        log.warn("Users service unavailable for user {}: {}", userId, throwable.getMessage());
        return Optional.empty();
    }

    public Optional<ProviderSummary> findProviderFallback(Long providerId, Throwable throwable) {
        log.warn("Provider service unavailable for provider {}: {}", providerId, throwable.getMessage());
        return Optional.empty();
    }

    public List<ProviderSummary> findProviderByUserFallback(Long userId, Throwable throwable) {
        log.warn("Provider service unavailable for user {}: {}", userId, throwable.getMessage());
        return List.of();
    }
}
