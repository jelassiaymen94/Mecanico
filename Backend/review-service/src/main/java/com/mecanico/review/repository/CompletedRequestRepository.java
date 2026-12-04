package com.mecanico.review.repository;

import com.mecanico.review.domain.CompletedRequest;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface CompletedRequestRepository extends MongoRepository<CompletedRequest, String> {

    Optional<CompletedRequest> findByRequestId(Long requestId);

    boolean existsByRequestId(Long requestId);

    List<CompletedRequest> findByCustomerIdAndReviewIdIsNullOrderByCompletedAtDesc(Long customerId);
}
