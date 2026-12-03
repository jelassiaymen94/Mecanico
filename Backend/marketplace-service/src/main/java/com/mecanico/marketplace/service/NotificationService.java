package com.mecanico.marketplace.service;

import com.mecanico.marketplace.dto.DeliveryResult;
import com.mecanico.marketplace.dto.NotificationPreferenceRequest;
import com.mecanico.marketplace.dto.NotificationPreferenceResponse;
import com.mecanico.marketplace.dto.NotificationResponse;
import com.mecanico.marketplace.dto.PageResponse;
import com.mecanico.marketplace.entity.AlertChannel;
import com.mecanico.marketplace.entity.Notification;
import com.mecanico.marketplace.entity.NotificationPreference;
import com.mecanico.marketplace.exception.BadRequestException;
import com.mecanico.marketplace.exception.ResourceNotFoundException;
import com.mecanico.marketplace.notification.AlertDispatcher;
import com.mecanico.marketplace.repository.NotificationPreferenceRepository;
import com.mecanico.marketplace.repository.NotificationRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Notification settings, the in-app inbox and test deliveries.
 */
@Service
@Transactional
public class NotificationService {

    static final String TEST_SUBJECT = "Mecanico test notification";
    static final String TEST_MESSAGE = "This is a test notification from the Mecanico marketplace.";

    private final NotificationPreferenceRepository preferenceRepository;
    private final NotificationRepository notificationRepository;
    private final AlertDispatcher alertDispatcher;

    public NotificationService(
            NotificationPreferenceRepository preferenceRepository,
            NotificationRepository notificationRepository,
            AlertDispatcher alertDispatcher
    ) {
        this.preferenceRepository = preferenceRepository;
        this.notificationRepository = notificationRepository;
        this.alertDispatcher = alertDispatcher;
    }

    @Transactional(readOnly = true)
    public NotificationPreferenceResponse getSettings(String userId) {
        return NotificationPreferenceResponse.from(findOrDefault(userId));
    }

    public NotificationPreferenceResponse updateSettings(String userId, NotificationPreferenceRequest request) {
        String email = request.email() == null || request.email().isBlank() ? null : request.email().trim();
        if (Boolean.TRUE.equals(request.emailEnabled()) && email == null) {
            throw new BadRequestException("An email address is required to enable email notifications");
        }
        NotificationPreference preference = preferenceRepository.findByUserId(userId)
                .orElseGet(() -> new NotificationPreference(userId));
        preference.setEnabled(request.enabled());
        preference.setPriceDropAlerts(request.priceDropAlerts());
        preference.setPriceIncreaseAlerts(request.priceIncreaseAlerts());
        preference.setMinChangePercent(request.minChangePercent());
        preference.setInAppEnabled(request.inAppEnabled());
        preference.setEmailEnabled(request.emailEnabled());
        preference.setEmail(email);
        return NotificationPreferenceResponse.from(preferenceRepository.save(preference));
    }

    /**
     * Sends a test message on every channel the user enabled and reports the outcome per channel.
     * Test messages are not stored in the inbox.
     */
    @Transactional(readOnly = true)
    public List<DeliveryResult> sendTest(String userId) {
        NotificationPreference preference = findOrDefault(userId);
        if (preference.activeChannels().isEmpty()) {
            throw new BadRequestException("No notification channel is enabled");
        }
        return preference.activeChannels().stream()
                .map(channel -> alertDispatcher.dispatch(channel, preference, TEST_SUBJECT, TEST_MESSAGE))
                .toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<NotificationResponse> list(String userId, AlertChannel channel, boolean unreadOnly, Pageable pageable) {
        AlertChannel effectiveChannel = channel == null ? AlertChannel.IN_APP : channel;
        Page<Notification> page = unreadOnly
                ? notificationRepository.findByUserIdAndChannelAndReadFalse(userId, effectiveChannel, pageable)
                : notificationRepository.findByUserIdAndChannel(userId, effectiveChannel, pageable);
        return PageResponse.from(page.map(NotificationResponse::from));
    }

    @Transactional(readOnly = true)
    public long unreadCount(String userId) {
        return notificationRepository.countByUserIdAndChannelAndReadFalse(userId, AlertChannel.IN_APP);
    }

    public NotificationResponse markRead(String userId, Long notificationId) {
        Notification notification = notificationRepository.findByIdAndUserId(notificationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification " + notificationId + " not found"));
        notification.setRead(true);
        return NotificationResponse.from(notificationRepository.save(notification));
    }

    public int markAllRead(String userId) {
        return notificationRepository.markAllRead(userId);
    }

    private NotificationPreference findOrDefault(String userId) {
        return preferenceRepository.findByUserId(userId).orElseGet(() -> NotificationPreference.defaultsFor(userId));
    }
}
