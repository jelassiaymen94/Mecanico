package com.mecanico.review.client;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class IntegrationService {

    public Optional<UserSummary> findUser(Long userId) {
        return Optional.empty();
    }

    public Optional<ProviderSummary> findProvider(Long providerId) {
        return Optional.empty();
    }

    public List<ProviderSummary> findProvidersByUser(Long userId) {
        return List.of();
    }

    public Long resolveProviderId(Long userId) {
        return userId;
    }

    public boolean providerOwns(Long providerId, Long userId) {
        return providerId.equals(userId);
    }
}
