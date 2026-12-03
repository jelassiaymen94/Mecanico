package com.mecanico.review.service;

import com.mecanico.review.domain.CompletedRequest;
import com.mecanico.review.event.RequestCompletedEvent;
import com.mecanico.review.exception.ApiException;
import com.mecanico.review.repository.CompletedRequestRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EntitlementServiceTest {

    @Mock
    private CompletedRequestRepository repository;

    @InjectMocks
    private EntitlementService entitlementService;

    @Test
    void registerIsIdempotent() {
        when(repository.existsByRequestId(42L)).thenReturn(true);

        entitlementService.register(new RequestCompletedEvent(42L, 3L, 7L, Instant.now()));

        verify(repository, never()).save(any());
    }

    @Test
    void registerRejectsMissingRequestId() {
        assertThatThrownBy(() -> entitlementService.register(new RequestCompletedEvent(null, 3L, 7L, Instant.now())))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void requireEligibleReturnsTheEntitlement() {
        CompletedRequest entitlement = new CompletedRequest(42L, 3L, 7L, Instant.now());
        when(repository.findByRequestId(42L)).thenReturn(Optional.of(entitlement));

        CompletedRequest result = entitlementService.requireEligible(42L, 3L);

        assertThat(result.getProviderId()).isEqualTo(7L);
    }

    @Test
    void requireEligibleRejectsUnknownRequest() {
        when(repository.findByRequestId(42L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> entitlementService.requireEligible(42L, 3L))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("not completed");
    }

    @Test
    void requireEligibleRejectsAlreadyReviewedRequest() {
        CompletedRequest entitlement = new CompletedRequest(42L, 3L, 7L, Instant.now());
        entitlement.markReviewed("review-1");
        when(repository.findByRequestId(42L)).thenReturn(Optional.of(entitlement));

        assertThatThrownBy(() -> entitlementService.requireEligible(42L, 3L))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("already been reviewed");
    }

    @Test
    void requireEligibleRejectsAnotherCustomer() {
        CompletedRequest entitlement = new CompletedRequest(42L, 3L, 7L, Instant.now());
        when(repository.findByRequestId(42L)).thenReturn(Optional.of(entitlement));

        assertThatThrownBy(() -> entitlementService.requireEligible(42L, 99L))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("own completed requests");
    }
}
