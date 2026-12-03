package com.mecanico.marketplace.service;

import com.mecanico.marketplace.dto.DeliveryResult;
import com.mecanico.marketplace.entity.AlertChannel;
import com.mecanico.marketplace.entity.AlertType;
import com.mecanico.marketplace.entity.Listing;
import com.mecanico.marketplace.entity.Notification;
import com.mecanico.marketplace.entity.NotificationPreference;
import com.mecanico.marketplace.entity.PriceWatch;
import com.mecanico.marketplace.notification.AlertDispatcher;
import com.mecanico.marketplace.repository.NotificationPreferenceRepository;
import com.mecanico.marketplace.repository.NotificationRepository;
import com.mecanico.marketplace.repository.PriceWatchRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Turns listing price changes into alerts for the users watching that listing,
 * according to each user's notification settings.
 */
@Service
@Transactional
public class PriceAlertService {

    private static final BigDecimal HUNDRED = new BigDecimal("100");

    private final PriceWatchRepository priceWatchRepository;
    private final NotificationPreferenceRepository preferenceRepository;
    private final NotificationRepository notificationRepository;
    private final AlertDispatcher alertDispatcher;

    public PriceAlertService(
            PriceWatchRepository priceWatchRepository,
            NotificationPreferenceRepository preferenceRepository,
            NotificationRepository notificationRepository,
            AlertDispatcher alertDispatcher
    ) {
        this.priceWatchRepository = priceWatchRepository;
        this.preferenceRepository = preferenceRepository;
        this.notificationRepository = notificationRepository;
        this.alertDispatcher = alertDispatcher;
    }

    /**
     * @return the notifications created (one per user and enabled channel)
     */
    public List<Notification> onPriceChanged(Listing listing, BigDecimal oldPrice, BigDecimal newPrice) {
        if (oldPrice == null || newPrice == null || oldPrice.compareTo(newPrice) == 0) {
            return List.of();
        }
        List<PriceWatch> watches = priceWatchRepository.findByListingId(listing.getId()).stream()
                .filter(watch -> !watch.getUserId().equals(listing.getSellerId()))
                .toList();
        if (watches.isEmpty()) {
            return List.of();
        }

        Map<String, NotificationPreference> preferences = preferenceRepository
                .findByUserIdIn(watches.stream().map(PriceWatch::getUserId).toList())
                .stream()
                .collect(Collectors.toMap(NotificationPreference::getUserId, Function.identity()));

        List<Notification> created = new ArrayList<>();
        for (PriceWatch watch : watches) {
            NotificationPreference preference = preferences.getOrDefault(
                    watch.getUserId(), NotificationPreference.defaultsFor(watch.getUserId()));
            Optional<AlertType> alertType = evaluate(preference, watch.getTargetPrice(), oldPrice, newPrice);
            if (alertType.isEmpty()) {
                continue;
            }
            String subject = subject(alertType.get(), listing);
            String message = message(alertType.get(), listing, oldPrice, newPrice);
            for (AlertChannel channel : preference.activeChannels()) {
                DeliveryResult result = alertDispatcher.dispatch(channel, preference, subject, message);
                Notification notification = new Notification(
                        watch.getUserId(), listing.getId(), alertType.get(), channel, message, oldPrice, newPrice);
                notification.setStatus(result.status());
                created.add(notificationRepository.save(notification));
            }
        }
        return created;
    }

    public void onListingDeleted(Long listingId) {
        priceWatchRepository.deleteByListingId(listingId);
    }

    /**
     * Decides which alert (if any) a price change should trigger for a user.
     * A reached target price always alerts; otherwise the change must meet the
     * user's minimum percentage and the matching direction must be enabled.
     */
    static Optional<AlertType> evaluate(
            NotificationPreference preference,
            BigDecimal targetPrice,
            BigDecimal oldPrice,
            BigDecimal newPrice
    ) {
        if (!preference.isEnabled() || preference.activeChannels().isEmpty()) {
            return Optional.empty();
        }
        int direction = newPrice.compareTo(oldPrice);
        if (direction == 0) {
            return Optional.empty();
        }
        if (targetPrice != null && newPrice.compareTo(targetPrice) <= 0 && oldPrice.compareTo(targetPrice) > 0) {
            return Optional.of(AlertType.TARGET_PRICE_REACHED);
        }
        if (changePercent(oldPrice, newPrice).compareTo(preference.getMinChangePercent()) < 0) {
            return Optional.empty();
        }
        if (direction < 0) {
            return preference.isPriceDropAlerts() ? Optional.of(AlertType.PRICE_DROP) : Optional.empty();
        }
        return preference.isPriceIncreaseAlerts() ? Optional.of(AlertType.PRICE_INCREASE) : Optional.empty();
    }

    static BigDecimal changePercent(BigDecimal oldPrice, BigDecimal newPrice) {
        if (oldPrice.signum() == 0) {
            return HUNDRED;
        }
        return newPrice.subtract(oldPrice).abs()
                .multiply(HUNDRED)
                .divide(oldPrice, 2, RoundingMode.HALF_UP);
    }

    private static String label(AlertType type) {
        return switch (type) {
            case PRICE_DROP -> "Price drop";
            case PRICE_INCREASE -> "Price increase";
            case TARGET_PRICE_REACHED -> "Target price reached";
        };
    }

    private static String subject(AlertType type, Listing listing) {
        return label(type) + ": " + listing.getTitle();
    }

    private static String message(AlertType type, Listing listing, BigDecimal oldPrice, BigDecimal newPrice) {
        String sign = newPrice.compareTo(oldPrice) < 0 ? "-" : "+";
        String text = String.format(
                "\"%s\" is now %s (was %s, %s%s%%).",
                listing.getTitle(),
                newPrice.setScale(2, RoundingMode.HALF_UP).toPlainString(),
                oldPrice.setScale(2, RoundingMode.HALF_UP).toPlainString(),
                sign,
                changePercent(oldPrice, newPrice).toPlainString()
        );
        String full = label(type) + ": " + text;
        return full.length() > 500 ? full.substring(0, 497) + "..." : full;
    }
}
