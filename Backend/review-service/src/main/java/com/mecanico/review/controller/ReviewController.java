package com.mecanico.review.controller;

import com.mecanico.review.dto.EligibleRequestResponse;
import com.mecanico.review.dto.FlagRequest;
import com.mecanico.review.dto.ModerationRequest;
import com.mecanico.review.dto.PageResponse;
import com.mecanico.review.dto.RatingResponse;
import com.mecanico.review.dto.ReplyRequest;
import com.mecanico.review.dto.ReviewCreateRequest;
import com.mecanico.review.dto.ReviewReplyResponse;
import com.mecanico.review.dto.ReviewResponse;
import com.mecanico.review.dto.ReviewStatsResponse;
import com.mecanico.review.dto.ReviewUpdateRequest;
import com.mecanico.review.domain.ReviewStatus;
import com.mecanico.review.security.CurrentUser;
import com.mecanico.review.service.EntitlementService;
import com.mecanico.review.service.ReviewService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/reviews")
@Tag(name = "Reviews", description = "MS5 - review lifecycle, provider ratings, moderation and replies")
public class ReviewController {

    private final ReviewService reviewService;
    private final EntitlementService entitlementService;
    private final CurrentUser currentUser;

    public ReviewController(ReviewService reviewService, EntitlementService entitlementService,
                            CurrentUser currentUser) {
        this.reviewService = reviewService;
        this.entitlementService = entitlementService;
        this.currentUser = currentUser;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a review for one of my completed requests")
    public ReviewResponse create(@Valid @RequestBody ReviewCreateRequest request) {
        return reviewService.create(request);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a review by id")
    public ReviewResponse get(@PathVariable String id) {
        return reviewService.get(id);
    }

    @GetMapping
    @Operation(summary = "List every review, optionally filtered by status (ADMIN)")
    public PageResponse<ReviewResponse> listAll(
            @RequestParam(required = false) ReviewStatus status,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return reviewService.listForAdmin(status, pageable);
    }

    @GetMapping("/provider/{providerId}")
    @Operation(summary = "List the published reviews of a provider")
    public PageResponse<ReviewResponse> listByProvider(
            @PathVariable Long providerId,
            @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return reviewService.listByProvider(providerId, pageable);
    }

    @GetMapping("/provider/{providerId}/rating")
    @Operation(summary = "Average rating and review count of a provider")
    public RatingResponse rating(@PathVariable Long providerId) {
        return reviewService.ratingByProvider(providerId);
    }

    @GetMapping("/provider/me")
    @Operation(summary = "List the reviews received by the current provider")
    public PageResponse<ReviewResponse> listForCurrentProvider(
            @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return reviewService.listByProvider(reviewService.currentProviderId(), pageable);
    }

    @GetMapping("/provider/me/rating")
    @Operation(summary = "Rating of the current provider")
    public RatingResponse currentProviderRating() {
        return reviewService.ratingByProvider(reviewService.currentProviderId());
    }

    @GetMapping("/customer/{customerId}")
    @Operation(summary = "List the reviews written by a customer")
    public PageResponse<ReviewResponse> listByCustomer(
            @PathVariable Long customerId,
            @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return reviewService.listByCustomer(customerId, pageable);
    }

    @GetMapping("/me")
    @Operation(summary = "List my reviews")
    public PageResponse<ReviewResponse> listMine(
            @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return reviewService.listMine(pageable);
    }

    @GetMapping("/eligible")
    @Operation(summary = "Completed requests I can still review")
    public List<EligibleRequestResponse> eligible() {
        return entitlementService.eligibleFor(currentUser.id());
    }

    @PutMapping("/{id}")
    @Operation(summary = "Edit my review")
    public ReviewResponse update(@PathVariable String id, @Valid @RequestBody ReviewUpdateRequest request) {
        return reviewService.update(id, request);
    }

    @PutMapping("/{id}/flag")
    @Operation(summary = "Flag a review for moderation")
    public ReviewResponse flag(@PathVariable String id, @Valid @RequestBody FlagRequest request) {
        return reviewService.flag(id, request.reason());
    }

    @PutMapping("/{id}/status")
    @Operation(summary = "Moderate a review (ADMIN)")
    public ReviewResponse moderate(@PathVariable String id, @Valid @RequestBody ModerationRequest request) {
        return reviewService.moderate(id, request);
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Soft delete a review (status REMOVED)")
    public ReviewResponse delete(@PathVariable String id) {
        return reviewService.delete(id);
    }

    @GetMapping("/stats")
    @Operation(summary = "Review counts by status (ADMIN)")
    public ReviewStatsResponse stats() {
        return reviewService.stats();
    }

    @PostMapping("/{id}/reply")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Reply to a review (PROVIDER)")
    public ReviewReplyResponse reply(@PathVariable String id, @Valid @RequestBody ReplyRequest request) {
        return reviewService.reply(id, request);
    }

    @PutMapping("/{id}/reply")
    @Operation(summary = "Edit my reply (PROVIDER)")
    public ReviewReplyResponse updateReply(@PathVariable String id, @Valid @RequestBody ReplyRequest request) {
        return reviewService.updateReply(id, request);
    }
}
