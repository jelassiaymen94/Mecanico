package com.mecanico.review.repository;

import com.mecanico.review.domain.ReviewReply;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ReviewReplyRepository extends JpaRepository<ReviewReply, String> {

    Optional<ReviewReply> findByReviewId(String reviewId);

    List<ReviewReply> findByReviewIdIn(Collection<String> reviewIds);

    boolean existsByReviewId(String reviewId);

    void deleteByReviewId(String reviewId);
}
