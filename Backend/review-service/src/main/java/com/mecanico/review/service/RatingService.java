package com.mecanico.review.service;

import com.mecanico.review.domain.Review;
import com.mecanico.review.domain.ReviewStatus;
import com.mecanico.review.dto.RatingResponse;
import com.mecanico.review.repository.ReviewRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class RatingService {

    private final ReviewRepository reviewRepository;

    public RatingService(ReviewRepository reviewRepository) {
        this.reviewRepository = reviewRepository;
    }

    public RatingResponse forProvider(Long providerId) {
        List<Review> published = reviewRepository.findByProviderIdAndStatus(providerId, ReviewStatus.PUBLISHED);
        return new RatingResponse(providerId, averageOf(published), published.size());
    }

    public double averageOf(List<Review> reviews) {
        if (reviews.isEmpty()) {
            return 0.0;
        }
        double average = reviews.stream().mapToInt(Review::getStars).average().orElse(0.0);
        return Math.round(average * 100.0) / 100.0;
    }
}
