package com.mecanico.marketplace.controller;

import com.mecanico.marketplace.dto.DeliveryResult;
import com.mecanico.marketplace.dto.NotificationPreferenceRequest;
import com.mecanico.marketplace.dto.NotificationPreferenceResponse;
import com.mecanico.marketplace.dto.NotificationResponse;
import com.mecanico.marketplace.dto.PageResponse;
import com.mecanico.marketplace.dto.PriceWatchRequest;
import com.mecanico.marketplace.dto.PriceWatchResponse;
import com.mecanico.marketplace.entity.AlertChannel;
import com.mecanico.marketplace.service.NotificationService;
import com.mecanico.marketplace.service.PriceWatchService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/users/{userId}")
@Tag(name = "Notifications", description = "Notification settings, price alerts and inbox")
public class NotificationController {

    private final NotificationService notificationService;
    private final PriceWatchService priceWatchService;

    public NotificationController(NotificationService notificationService, PriceWatchService priceWatchService) {
        this.notificationService = notificationService;
        this.priceWatchService = priceWatchService;
    }

    @GetMapping("/notification-settings")
    @Operation(summary = "Get notification settings (defaults when never saved)")
    public NotificationPreferenceResponse getSettings(@PathVariable String userId) {
        return notificationService.getSettings(userId);
    }

    @PutMapping("/notification-settings")
    @Operation(summary = "Save notification settings")
    public NotificationPreferenceResponse updateSettings(
            @PathVariable String userId,
            @Valid @RequestBody NotificationPreferenceRequest request
    ) {
        return notificationService.updateSettings(userId, request);
    }

    @PostMapping("/notification-settings/test")
    @Operation(summary = "Send a test notification on every enabled channel")
    public List<DeliveryResult> sendTest(@PathVariable String userId) {
        return notificationService.sendTest(userId);
    }

    @GetMapping("/price-watches")
    @Operation(summary = "List the listings whose price the user follows")
    public List<PriceWatchResponse> listWatches(@PathVariable String userId) {
        return priceWatchService.list(userId);
    }

    @PostMapping("/price-watches")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Follow the price of a listing")
    public PriceWatchResponse createWatch(@PathVariable String userId, @Valid @RequestBody PriceWatchRequest request) {
        return priceWatchService.create(userId, request);
    }

    @DeleteMapping("/price-watches/{watchId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Stop following the price of a listing")
    public void deleteWatch(@PathVariable String userId, @PathVariable Long watchId) {
        priceWatchService.delete(userId, watchId);
    }

    @GetMapping("/notifications")
    @Operation(summary = "List notifications (in-app inbox by default)")
    public PageResponse<NotificationResponse> listNotifications(
            @PathVariable String userId,
            @RequestParam(required = false) AlertChannel channel,
            @RequestParam(defaultValue = "false") boolean unreadOnly,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return notificationService.list(userId, channel, unreadOnly, pageable);
    }

    @GetMapping("/notifications/unread-count")
    @Operation(summary = "Count unread in-app notifications")
    public Map<String, Long> unreadCount(@PathVariable String userId) {
        return Map.of("count", notificationService.unreadCount(userId));
    }

    @PatchMapping("/notifications/{notificationId}/read")
    @Operation(summary = "Mark a notification as read")
    public NotificationResponse markRead(@PathVariable String userId, @PathVariable Long notificationId) {
        return notificationService.markRead(userId, notificationId);
    }

    @PostMapping("/notifications/read-all")
    @Operation(summary = "Mark all notifications as read")
    public Map<String, Integer> markAllRead(@PathVariable String userId) {
        return Map.of("updated", notificationService.markAllRead(userId));
    }
}
