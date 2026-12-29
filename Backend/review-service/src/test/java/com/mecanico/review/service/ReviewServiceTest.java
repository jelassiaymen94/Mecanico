package com.mecanico.review.service;

import com.mecanico.review.client.IntegrationService;
import com.mecanico.review.domain.CompletedRequest;
import com.mecanico.review.domain.Review;
import com.mecanico.review.domain.ReviewStatus;
import com.mecanico.review.dto.ModerationRequest;
import com.mecanico.review.dto.ReplyRequest;
import com.mecanico.review.dto.ReviewCreateRequest;
import com.mecanico.review.dto.ReviewResponse;
import com.mecanico.review.dto.ReviewUpdateRequest;
import com.mecanico.review.event.ReviewEventPublisher;
import com.mecanico.review.exception.ApiException;
import com.mecanico.review.repository.ReviewReplyRepository;
import com.mecanico.review.repository.ReviewRepository;
import com.mecanico.review.security.AuthUser;
import com.mecanico.review.security.CurrentUser;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ReviewServiceTest {

    @Mock
    private ReviewRepository reviewRepository;
    @Mock
    private ReviewReplyRepository replyRepository;
    @Mock
    private EntitlementService entitlementService;
    @Mock
    private RatingService ratingService;
    @Mock
    private IntegrationService integrationService;
    @Mock
    private ReviewEventPublisher eventPublisher;
    @Mock
    private CurrentUser currentUser;

    private ReviewService reviewService;

    @BeforeEach
    void setUp() {
        reviewService = new ReviewService(reviewRepository, replyRepository, entitlementService, ratingService,
                integrationService, eventPublisher, currentUser, true);
        when(reviewRepository.save(any(Review.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void createPublishesReviewAndConsumesEntitlement() {
        signedIn(3L, "DRIVER");
        when(entitlementService.requireEligible(42L, 3L))
                .thenReturn(new CompletedRequest(42L, 3L, 7L, Instant.now()));
        when(reviewRepository.existsByRequestId(42L)).thenReturn(false);

        ReviewResponse response = reviewService.create(new ReviewCreateRequest(42L, 5, "  Excellent  "));

        assertThat(response.status()).isEqualTo(ReviewStatus.PUBLISHED);
        assertThat(response.providerId()).isEqualTo(7L);
        assertThat(response.customerId()).isEqualTo(3L);
        assertThat(response.comment()).isEqualTo("Excellent");
        verify(entitlementService).markReviewed(eq(42L), any());
        verify(eventPublisher).publishCreated(any(Review.class));
    }

    @Test
    void createRejectsDuplicateRequest() {
        signedIn(3L, "DRIVER");
        when(entitlementService.requireEligible(42L, 3L))
                .thenReturn(new CompletedRequest(42L, 3L, 7L, Instant.now()));
        when(reviewRepository.existsByRequestId(42L)).thenReturn(true);

        assertThatThrownBy(() -> reviewService.create(new ReviewCreateRequest(42L, 5, "Hello")))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("already been reviewed");
        verify(reviewRepository, never()).save(any());
    }

    @Test
    void updateRejectsAnotherAuthor() {
        signedIn(99L, "DRIVER");
        when(reviewRepository.findById("r1")).thenReturn(Optional.of(review(3L, ReviewStatus.PUBLISHED)));

        assertThatThrownBy(() -> reviewService.update("r1", new ReviewUpdateRequest(4, "ok")))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Only the author");
    }

    @Test
    void updateRejectsRemovedReview() {
        signedIn(3L, "DRIVER");
        when(reviewRepository.findById("r1")).thenReturn(Optional.of(review(3L, ReviewStatus.REMOVED)));

        assertThatThrownBy(() -> reviewService.update("r1", new ReviewUpdateRequest(4, "ok")))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("cannot be edited");
    }

    @Test
    void flagRejectsOwnReview() {
        signedIn(3L, "DRIVER");
        when(reviewRepository.findById("r1")).thenReturn(Optional.of(review(3L, ReviewStatus.PUBLISHED)));

        assertThatThrownBy(() -> reviewService.flag("r1", "spam"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("cannot flag your own review");
    }

    @Test
    void flagMovesPublishedReviewToFlagged() {
        signedIn(5L, "DRIVER");
        when(reviewRepository.findById("r1")).thenReturn(Optional.of(review(3L, ReviewStatus.PUBLISHED)));

        ReviewResponse response = reviewService.flag("r1", "  abusive  ");

        assertThat(response.status()).isEqualTo(ReviewStatus.FLAGGED);
        assertThat(response.flagReason()).isEqualTo("abusive");
        verify(eventPublisher).publishUpdated(any(Review.class));
    }

    @Test
    void moderationRequiresAdmin() {
        signedIn(3L, "DRIVER");
        when(currentUser.isAdmin()).thenReturn(false);

        assertThatThrownBy(() -> reviewService.moderate("r1", new ModerationRequest(ReviewStatus.REMOVED, null)))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("administrator");
    }

    @Test
    void moderationRejectsInvalidTransition() {
        signedIn(9L, "ADMIN");
        when(currentUser.isAdmin()).thenReturn(true);
        when(reviewRepository.findById("r1")).thenReturn(Optional.of(review(3L, ReviewStatus.PUBLISHED)));

        assertThatThrownBy(() -> reviewService.moderate("r1", new ModerationRequest(ReviewStatus.REJECTED, null)))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("not allowed");
    }

    @Test
    void deleteSoftRemovesReview() {
        signedIn(3L, "DRIVER");
        when(reviewRepository.findById("r1")).thenReturn(Optional.of(review(3L, ReviewStatus.PUBLISHED)));

        ReviewResponse response = reviewService.delete("r1");

        assertThat(response.status()).isEqualTo(ReviewStatus.REMOVED);
        verify(eventPublisher).publishUpdated(any(Review.class));
    }

    @Test
    void providerRepliesToOwnReview() {
        signedIn(7L, "PROVIDER");
        when(currentUser.isProvider()).thenReturn(true);
        when(reviewRepository.findById("r1")).thenReturn(Optional.of(review(3L, ReviewStatus.PUBLISHED)));
        when(integrationService.providerOwns(7L, 7L)).thenReturn(true);
        when(replyRepository.existsByReviewId("r1")).thenReturn(false);
        when(replyRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        var response = reviewService.reply("r1", new ReplyRequest("Merci !"));

        assertThat(response.message()).isEqualTo("Merci !");
        assertThat(response.providerId()).isEqualTo(7L);
    }

    @Test
    void providerCannotReplyTwice() {
        signedIn(7L, "PROVIDER");
        when(currentUser.isProvider()).thenReturn(true);
        when(reviewRepository.findById("r1")).thenReturn(Optional.of(review(3L, ReviewStatus.PUBLISHED)));
        when(integrationService.providerOwns(7L, 7L)).thenReturn(true);
        when(replyRepository.existsByReviewId("r1")).thenReturn(true);

        assertThatThrownBy(() -> reviewService.reply("r1", new ReplyRequest("Merci !")))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("reply already exists");
    }

    @Test
    void listByProviderReturnsOnlyPublishedPage() {
        Pageable pageable = PageRequest.of(0, 10);
        Page<Review> page = new PageImpl<>(List.of(review(3L, ReviewStatus.PUBLISHED)));
        when(reviewRepository.findByProviderIdAndStatus(7L, ReviewStatus.PUBLISHED, pageable)).thenReturn(page);
        when(replyRepository.findByReviewIdIn(any())).thenReturn(List.of());

        var response = reviewService.listByProvider(7L, pageable);

        assertThat(response.totalElements()).isEqualTo(1);
        assertThat(response.content()).hasSize(1);
    }

    private void signedIn(Long id, String role) {
        when(currentUser.require()).thenReturn(new AuthUser(id, "user" + id + "@test.tn", role, "User " + id));
        when(currentUser.role()).thenReturn(role);
        when(currentUser.id()).thenReturn(id);
    }

    private Review review(Long customerId, ReviewStatus status) {
        return new Review(42L, customerId, 7L, 5, "comment",
                com.mecanico.review.domain.ReviewSource.CLIENT, status);
    }
}
