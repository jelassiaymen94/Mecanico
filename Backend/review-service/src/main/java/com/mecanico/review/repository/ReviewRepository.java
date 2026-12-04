package com.mecanico.review.repository;

import com.mecanico.review.domain.Review;
import com.mecanico.review.domain.ReviewStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface ReviewRepository extends MongoRepository<Review, String> {

    Page<Review> findByProviderIdAndStatus(Long providerId, ReviewStatus status, Pageable pageable);

    Page<Review> findByCustomerId(Long customerId, Pageable pageable);

    List<Review> findByProviderIdAndStatus(Long providerId, ReviewStatus status);

    List<Review> findByStatus(ReviewStatus status);

    Page<Review> findByStatus(ReviewStatus status, Pageable pageable);

    boolean existsByRequestId(Long requestId);

    long countByStatus(ReviewStatus status);
}
