package com.mecanico.review.service;

import com.mecanico.review.domain.CompletedRequest;
import com.mecanico.review.dto.EligibleRequestResponse;
import com.mecanico.review.event.RequestCompletedEvent;
import com.mecanico.review.exception.ApiException;
import com.mecanico.review.repository.CompletedRequestRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class EntitlementService {

    private static final Logger log = LoggerFactory.getLogger(EntitlementService.class);

    private final CompletedRequestRepository repository;

    public EntitlementService(CompletedRequestRepository repository) {
        this.repository = repository;
    }

    /** Idempotent registration of a completed request (event may be delivered twice). */
    public void register(RequestCompletedEvent event) {
        if (event == null || event.requestId() == null || event.customerId() == null) {
            throw new IllegalArgumentException("RequestCompleted event must contain requestId and customerId");
        }
        if (repository.existsByRequestId(event.requestId())) {
            log.debug("Completed request {} already registered", event.requestId());
            return;
        }
        try {
            repository.save(new CompletedRequest(
                    event.requestId(),
                    event.customerId(),
                    event.providerId(),
                    event.completedAt()));
            log.info("Registered completed request {} (customer {})", event.requestId(), event.customerId());
        } catch (DuplicateKeyException exception) {
            log.debug("Completed request {} registered concurrently", event.requestId());
        }
    }

    public CompletedRequest requireEligible(Long requestId, Long customerId) {
        CompletedRequest entitlement = repository.findByRequestId(requestId)
                .orElseThrow(() -> ApiException.badRequest(
                        "Request " + requestId + " is not completed yet or does not exist"));
        if (entitlement.isReviewed()) {
            throw ApiException.conflict("Request " + requestId + " has already been reviewed");
        }
        if (!entitlement.getCustomerId().equals(customerId)) {
            throw ApiException.forbidden("You can only review your own completed requests");
        }
        return entitlement;
    }

    public void markReviewed(Long requestId, String reviewId) {
        repository.findByRequestId(requestId).ifPresent(entitlement -> {
            entitlement.markReviewed(reviewId);
            repository.save(entitlement);
        });
    }

    public List<EligibleRequestResponse> eligibleFor(Long customerId) {
        return repository.findByCustomerIdAndReviewIdIsNullOrderByCompletedAtDesc(customerId).stream()
                .map(entitlement -> new EligibleRequestResponse(
                        entitlement.getRequestId(),
                        entitlement.getProviderId(),
                        entitlement.getCompletedAt()))
                .toList();
    }
}
