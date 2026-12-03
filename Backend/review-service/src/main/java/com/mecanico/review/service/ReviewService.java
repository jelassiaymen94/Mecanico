package com.mecanico.review.service;

import com.mecanico.review.client.IntegrationService;
import com.mecanico.review.domain.CompletedRequest;
import com.mecanico.review.domain.Review;
import com.mecanico.review.domain.ReviewReply;
import com.mecanico.review.domain.ReviewSource;
import com.mecanico.review.domain.ReviewStatus;
import com.mecanico.review.dto.ModerationRequest;
import com.mecanico.review.dto.PageResponse;
import com.mecanico.review.dto.RatingResponse;
import com.mecanico.review.dto.ReplyRequest;
import com.mecanico.review.dto.ReviewCreateRequest;
import com.mecanico.review.dto.ReviewReplyResponse;
import com.mecanico.review.dto.ReviewResponse;
import com.mecanico.review.dto.ReviewStatsResponse;
import com.mecanico.review.dto.ReviewUpdateRequest;
import com.mecanico.review.event.ReviewEventPublisher;
import com.mecanico.review.exception.ApiException;
import com.mecanico.review.repository.ReviewReplyRepository;
import com.mecanico.review.repository.ReviewRepository;
import com.mecanico.review.security.AuthUser;
import com.mecanico.review.security.CurrentUser;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ReviewService {

    private static final Logger log = LoggerFactory.getLogger(ReviewService.class);

    private final ReviewRepository reviewRepository;
    private final ReviewReplyRepository replyRepository;
    private final EntitlementService entitlementService;
    private final RatingService ratingService;
    private final IntegrationService integrationService;
    private final ReviewEventPublisher eventPublisher;
    private final CurrentUser currentUser;
    private final boolean autoPublish;

    public ReviewService(
            ReviewRepository reviewRepository,
            ReviewReplyRepository replyRepository,
            EntitlementService entitlementService,
            RatingService ratingService,
            IntegrationService integrationService,
            ReviewEventPublisher eventPublisher,
            CurrentUser currentUser,
            @Value("${mecanico.reviews.auto-publish:true}") boolean autoPublish) {
        this.reviewRepository = reviewRepository;
        this.replyRepository = replyRepository;
        this.entitlementService = entitlementService;
        this.ratingService = ratingService;
        this.integrationService = integrationService;
        this.eventPublisher = eventPublisher;
        this.currentUser = currentUser;
        this.autoPublish = autoPublish;
    }

    public ReviewResponse create(ReviewCreateRequest request) {
        AuthUser user = currentUser.require();
        CompletedRequest entitlement = entitlementService.requireEligible(request.requestId(), user.id());

        if (entitlement.getProviderId() == null) {
            throw ApiException.badRequest("Request " + request.requestId() + " has no provider assigned");
        }
        if (reviewRepository.existsByRequestId(request.requestId())) {
            throw ApiException.conflict("Request " + request.requestId() + " has already been reviewed");
        }

        integrationService.findUser(user.id())
                .ifPresent(found -> log.debug("Review author {} is {}", user.id(), found.fullName()));

        ReviewSource source = currentUser.isProvider() ? ReviewSource.PROVIDER : ReviewSource.CLIENT;
        ReviewStatus initialStatus = autoPublish ? ReviewStatus.PUBLISHED : ReviewStatus.PENDING;

        Review review = new Review(
                request.requestId(),
                user.id(),
                entitlement.getProviderId(),
                request.stars(),
                normalizeComment(request.comment()),
                source,
                initialStatus);

        Review saved = reviewRepository.save(review);
        entitlementService.markReviewed(request.requestId(), saved.getId());
        eventPublisher.publishCreated(saved);
        log.info("Review {} created for request {} by customer {}", saved.getId(), saved.getRequestId(), user.id());
        return ReviewResponse.from(saved);
    }

    public ReviewResponse get(String id) {
        Review review = findReview(id);
        AuthUser user = currentUser.require();
        if (review.getStatus() != ReviewStatus.PUBLISHED && !isAuthorOrAdmin(review, user)) {
            throw ApiException.notFound("Review " + id + " not found");
        }
        return toResponse(review);
    }

    public PageResponse<ReviewResponse> listByProvider(Long providerId, Pageable pageable) {
        Page<Review> page = reviewRepository.findByProviderIdAndStatus(providerId, ReviewStatus.PUBLISHED, pageable);
        return PageResponse.from(mapPage(page));
    }

    public PageResponse<ReviewResponse> listForAdmin(ReviewStatus status, Pageable pageable) {
        if (!currentUser.isAdmin()) {
            throw ApiException.forbidden("Only an administrator can list every review");
        }
        Page<Review> page = status == null
                ? reviewRepository.findAll(pageable)
                : reviewRepository.findByStatus(status, pageable);
        return PageResponse.from(mapPage(page));
    }

    public RatingResponse ratingByProvider(Long providerId) {
        return ratingService.forProvider(providerId);
    }

    public Long currentProviderId() {
        return integrationService.resolveProviderId(currentUser.id());
    }

    public PageResponse<ReviewResponse> listMine(Pageable pageable) {
        Page<Review> page = reviewRepository.findByCustomerId(currentUser.id(), pageable);
        return PageResponse.from(mapPage(page));
    }

    public PageResponse<ReviewResponse> listByCustomer(Long customerId, Pageable pageable) {
        AuthUser user = currentUser.require();
        if (!customerId.equals(user.id()) && !currentUser.isAdmin()) {
            throw ApiException.forbidden("You can only consult your own reviews");
        }
        Page<Review> page = reviewRepository.findByCustomerId(customerId, pageable);
        return PageResponse.from(mapPage(page));
    }

    public ReviewResponse update(String id, ReviewUpdateRequest request) {
        Review review = findReview(id);
        AuthUser user = currentUser.require();
        if (!review.getCustomerId().equals(user.id())) {
            throw ApiException.forbidden("Only the author can edit a review");
        }
        if (!review.isEditable()) {
            throw ApiException.conflict("Review " + id + " cannot be edited in status " + review.getStatus());
        }
        review.applyContent(request.stars(), normalizeComment(request.comment()));
        Review saved = reviewRepository.save(review);
        eventPublisher.publishUpdated(saved);
        return toResponse(saved);
    }

    public ReviewResponse flag(String id, String reason) {
        Review review = findReview(id);
        AuthUser user = currentUser.require();
        if (review.getCustomerId().equals(user.id())) {
            throw ApiException.badRequest("You cannot flag your own review");
        }
        if (!review.getStatus().canTransitionTo(ReviewStatus.FLAGGED)) {
            throw ApiException.conflict("Review " + id + " cannot be flagged in status " + review.getStatus());
        }
        review.flag(reason.trim(), user.id());
        Review saved = reviewRepository.save(review);
        eventPublisher.publishUpdated(saved);
        return toResponse(saved);
    }

    public ReviewResponse moderate(String id, ModerationRequest request) {
        AuthUser user = currentUser.require();
        if (!currentUser.isAdmin()) {
            throw ApiException.forbidden("Only an administrator can moderate reviews");
        }
        Review review = findReview(id);
        if (!review.getStatus().canTransitionTo(request.status())) {
            throw ApiException.conflict(
                    "Transition " + review.getStatus() + " -> " + request.status() + " is not allowed");
        }
        review.moderate(request.status(), normalizeComment(request.comment()), user.id());
        Review saved = reviewRepository.save(review);
        eventPublisher.publishUpdated(saved);
        log.info("Review {} moderated to {} by admin {}", id, request.status(), user.id());
        return toResponse(saved);
    }

    public ReviewResponse delete(String id) {
        Review review = findReview(id);
        AuthUser user = currentUser.require();
        if (!review.getCustomerId().equals(user.id()) && !currentUser.isAdmin()) {
            throw ApiException.forbidden("Only the author or an administrator can remove a review");
        }
        if (review.getStatus() == ReviewStatus.REMOVED) {
            throw ApiException.conflict("Review " + id + " is already removed");
        }
        review.remove(user.id(), null);
        Review saved = reviewRepository.save(review);
        eventPublisher.publishUpdated(saved);
        return toResponse(saved);
    }

    public ReviewStatsResponse stats() {
        if (!currentUser.isAdmin()) {
            throw ApiException.forbidden("Only an administrator can consult review statistics");
        }
        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (ReviewStatus status : ReviewStatus.values()) {
            byStatus.put(status.name(), reviewRepository.countByStatus(status));
        }
        long total = reviewRepository.count();
        return new ReviewStatsResponse(total, byStatus, publishedAverage());
    }

    public ReviewReplyResponse reply(String reviewId, ReplyRequest request) {
        Review review = findReview(reviewId);
        Long userId = currentUser.id();
        if (!currentUser.isProvider() || !integrationService.providerOwns(review.getProviderId(), userId)) {
            throw ApiException.forbidden("Only the provider of this review can reply");
        }
        if (replyRepository.existsByReviewId(reviewId)) {
            throw ApiException.conflict("A reply already exists for this review");
        }
        ReviewReply reply = replyRepository.save(
                new ReviewReply(reviewId, review.getProviderId(), request.message().trim()));
        return ReviewReplyResponse.from(reply);
    }

    public ReviewReplyResponse updateReply(String reviewId, ReplyRequest request) {
        Review review = findReview(reviewId);
        Long userId = currentUser.id();
        if (!currentUser.isProvider() || !integrationService.providerOwns(review.getProviderId(), userId)) {
            throw ApiException.forbidden("Only the provider of this review can reply");
        }
        ReviewReply reply = replyRepository.findByReviewId(reviewId)
                .orElseThrow(() -> ApiException.notFound("No reply exists for review " + reviewId));
        reply.updateMessage(request.message().trim());
        return ReviewReplyResponse.from(replyRepository.save(reply));
    }

    private double publishedAverage() {
        List<Review> published = reviewRepository.findByStatus(ReviewStatus.PUBLISHED);
        return ratingService.averageOf(published);
    }

    private Review findReview(String id) {
        return reviewRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Review " + id + " not found"));
    }

    private boolean isAuthorOrAdmin(Review review, AuthUser user) {
        return review.getCustomerId().equals(user.id()) || "ADMIN".equals(user.role());
    }

    private ReviewResponse toResponse(Review review) {
        ReviewReply reply = replyRepository.findByReviewId(review.getId()).orElse(null);
        return ReviewResponse.from(review, reply);
    }

    private Page<ReviewResponse> mapPage(Page<Review> page) {
        List<String> ids = page.getContent().stream().map(Review::getId).toList();
        Map<String, ReviewReply> replies = ids.isEmpty()
                ? Map.of()
                : replyRepository.findByReviewIdIn(ids).stream()
                        .collect(Collectors.toMap(ReviewReply::getReviewId, Function.identity()));
        return page.map(review -> ReviewResponse.from(review, replies.get(review.getId())));
    }

    private String normalizeComment(String comment) {
        if (comment == null) {
            return null;
        }
        String trimmed = comment.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
