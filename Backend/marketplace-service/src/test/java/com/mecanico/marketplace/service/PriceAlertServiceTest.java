package com.mecanico.marketplace.service;

import com.mecanico.marketplace.dto.DeliveryResult;
import com.mecanico.marketplace.entity.AlertChannel;
import com.mecanico.marketplace.entity.AlertType;
import com.mecanico.marketplace.entity.DeliveryStatus;
import com.mecanico.marketplace.entity.ItemCondition;
import com.mecanico.marketplace.entity.Listing;
import com.mecanico.marketplace.entity.ListingCategory;
import com.mecanico.marketplace.entity.Notification;
import com.mecanico.marketplace.entity.NotificationPreference;
import com.mecanico.marketplace.entity.PriceWatch;
import com.mecanico.marketplace.notification.AlertDispatcher;
import com.mecanico.marketplace.repository.NotificationPreferenceRepository;
import com.mecanico.marketplace.repository.NotificationRepository;
import com.mecanico.marketplace.repository.PriceWatchRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PriceAlertServiceTest {

    @Mock
    private PriceWatchRepository priceWatchRepository;
    @Mock
    private NotificationPreferenceRepository preferenceRepository;
    @Mock
    private NotificationRepository notificationRepository;
    @Mock
    private AlertDispatcher alertDispatcher;

    @InjectMocks
    private PriceAlertService priceAlertService;

    private Listing listing;

    @BeforeEach
    void setUp() {
        listing = new Listing("seller-1", "Brake pads", "Front brake pads", ListingCategory.BRAKES,
                "Bosch", "Clio 4", ItemCondition.NEW, new BigDecimal("90.00"), 5, "Tunis");
        ReflectionTestUtils.setField(listing, "id", 7L);
        lenient().when(notificationRepository.save(any(Notification.class))).thenAnswer(invocation -> invocation.getArgument(0));
        lenient().when(alertDispatcher.dispatch(any(), any(), anyString(), anyString()))
                .thenAnswer(invocation -> new DeliveryResult(invocation.getArgument(0), DeliveryStatus.SENT, "ok"));
    }

    @Test
    void priceDropNotifiesWatcherWithDefaultSettingsInApp() {
        when(priceWatchRepository.findByListingId(7L)).thenReturn(List.of(new PriceWatch("buyer-1", 7L, null)));
        when(preferenceRepository.findByUserIdIn(anyCollection())).thenReturn(List.of());

        List<Notification> created = priceAlertService.onPriceChanged(listing, new BigDecimal("100.00"), new BigDecimal("90.00"));

        assertThat(created).hasSize(1);
        Notification notification = created.get(0);
        assertThat(notification.getUserId()).isEqualTo("buyer-1");
        assertThat(notification.getType()).isEqualTo(AlertType.PRICE_DROP);
        assertThat(notification.getChannel()).isEqualTo(AlertChannel.IN_APP);
        assertThat(notification.getStatus()).isEqualTo(DeliveryStatus.SENT);
        assertThat(notification.getMessage()).contains("Brake pads", "90.00", "100.00", "-10.00%");
    }

    @Test
    void deliversOnEveryEnabledChannelAndRecordsStatus() {
        NotificationPreference preference = new NotificationPreference("buyer-1");
        preference.setEmailEnabled(true);
        preference.setEmail("buyer@example.com");
        when(priceWatchRepository.findByListingId(7L)).thenReturn(List.of(new PriceWatch("buyer-1", 7L, null)));
        when(preferenceRepository.findByUserIdIn(anyCollection())).thenReturn(List.of(preference));
        when(alertDispatcher.dispatch(eq(AlertChannel.EMAIL), any(), anyString(), anyString()))
                .thenReturn(new DeliveryResult(AlertChannel.EMAIL, DeliveryStatus.FAILED, "boom"));

        List<Notification> created = priceAlertService.onPriceChanged(listing, new BigDecimal("100.00"), new BigDecimal("50.00"));

        assertThat(created).extracting(Notification::getChannel)
                .containsExactlyInAnyOrder(AlertChannel.IN_APP, AlertChannel.EMAIL);
        assertThat(created).filteredOn(n -> n.getChannel() == AlertChannel.EMAIL)
                .extracting(Notification::getStatus).containsExactly(DeliveryStatus.FAILED);
    }

    @Test
    void sellerIsNotNotifiedAboutOwnListing() {
        when(priceWatchRepository.findByListingId(7L)).thenReturn(List.of(new PriceWatch("seller-1", 7L, null)));

        assertThat(priceAlertService.onPriceChanged(listing, new BigDecimal("100.00"), new BigDecimal("50.00"))).isEmpty();
        verify(notificationRepository, never()).save(any());
    }

    @Test
    void unchangedPriceDoesNothing() {
        assertThat(priceAlertService.onPriceChanged(listing, new BigDecimal("90.00"), new BigDecimal("90.0"))).isEmpty();
        verifyNoInteractions(priceWatchRepository, notificationRepository, alertDispatcher);
    }

    @Test
    void evaluateRespectsMinimumChangePercent() {
        NotificationPreference preference = NotificationPreference.defaultsFor("u");
        preference.setMinChangePercent(new BigDecimal("10.00"));

        assertThat(PriceAlertService.evaluate(preference, null, new BigDecimal("100"), new BigDecimal("95"))).isEmpty();
        assertThat(PriceAlertService.evaluate(preference, null, new BigDecimal("100"), new BigDecimal("90")))
                .contains(AlertType.PRICE_DROP);
    }

    @Test
    void evaluateRespectsDirectionToggles() {
        NotificationPreference preference = NotificationPreference.defaultsFor("u");

        assertThat(PriceAlertService.evaluate(preference, null, new BigDecimal("100"), new BigDecimal("150"))).isEmpty();

        preference.setPriceIncreaseAlerts(true);
        preference.setPriceDropAlerts(false);
        assertThat(PriceAlertService.evaluate(preference, null, new BigDecimal("100"), new BigDecimal("150")))
                .contains(AlertType.PRICE_INCREASE);
        assertThat(PriceAlertService.evaluate(preference, null, new BigDecimal("100"), new BigDecimal("50"))).isEmpty();
    }

    @Test
    void evaluateTargetPriceOverridesThresholdOnlyWhenCrossed() {
        NotificationPreference preference = NotificationPreference.defaultsFor("u");
        preference.setMinChangePercent(new BigDecimal("50.00"));
        preference.setPriceDropAlerts(false);
        BigDecimal target = new BigDecimal("80");

        assertThat(PriceAlertService.evaluate(preference, target, new BigDecimal("82"), new BigDecimal("80")))
                .contains(AlertType.TARGET_PRICE_REACHED);
        // Already below target: a further small drop is not a new "target reached" event.
        assertThat(PriceAlertService.evaluate(preference, target, new BigDecimal("79"), new BigDecimal("78"))).isEmpty();
    }

    @Test
    void evaluateReturnsEmptyWhenDisabledOrNoChannel() {
        NotificationPreference disabled = NotificationPreference.defaultsFor("u");
        disabled.setEnabled(false);
        NotificationPreference noChannel = NotificationPreference.defaultsFor("u");
        noChannel.setInAppEnabled(false);

        assertThat(PriceAlertService.evaluate(disabled, null, new BigDecimal("100"), new BigDecimal("10"))).isEmpty();
        assertThat(PriceAlertService.evaluate(noChannel, null, new BigDecimal("100"), new BigDecimal("10"))).isEmpty();
    }

    @Test
    void changePercentHandlesZeroOldPrice() {
        assertThat(PriceAlertService.changePercent(BigDecimal.ZERO, new BigDecimal("10"))).isEqualByComparingTo("100");
        assertThat(PriceAlertService.changePercent(new BigDecimal("3"), new BigDecimal("2"))).isEqualByComparingTo("33.33");
    }
}
