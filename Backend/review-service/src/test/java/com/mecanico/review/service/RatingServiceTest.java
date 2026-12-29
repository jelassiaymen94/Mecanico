package com.mecanico.review.service;

import com.mecanico.review.domain.Review;
import com.mecanico.review.domain.ReviewStatus;
import com.mecanico.review.dto.RatingResponse;
import com.mecanico.review.repository.ReviewRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RatingServiceTest {

    @Mock
    private ReviewRepository reviewRepository;

    @InjectMocks
    private RatingService ratingService;

    @Test
    void averagesPublishedReviews() {
        when(reviewRepository.findByProviderIdAndStatus(7L, ReviewStatus.PUBLISHED))
                .thenReturn(List.of(review(5), review(4), review(4)));

        RatingResponse rating = ratingService.forProvider(7L);

        assertThat(rating.averageStars()).isEqualTo(4.33);
        assertThat(rating.totalReviews()).isEqualTo(3);
    }

    @Test
    void unknownProviderHasZeroRating() {
        when(reviewRepository.findByProviderIdAndStatus(7L, ReviewStatus.PUBLISHED)).thenReturn(List.of());

        RatingResponse rating = ratingService.forProvider(7L);

        assertThat(rating.averageStars()).isZero();
        assertThat(rating.totalReviews()).isZero();
    }

    @Test
    void averageOfEmptyListIsZero() {
        assertThat(ratingService.averageOf(List.of())).isZero();
    }

    private Review review(int stars) {
        return new Review(1L, 2L, 7L, stars, "comment",
                com.mecanico.review.domain.ReviewSource.CLIENT, ReviewStatus.PUBLISHED);
    }
}
