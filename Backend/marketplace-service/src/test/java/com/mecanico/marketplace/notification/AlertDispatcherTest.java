package com.mecanico.marketplace.notification;

import com.mecanico.marketplace.dto.DeliveryResult;
import com.mecanico.marketplace.entity.AlertChannel;
import com.mecanico.marketplace.entity.DeliveryStatus;
import com.mecanico.marketplace.entity.NotificationPreference;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class AlertDispatcherTest {

    private final NotificationPreference recipient = NotificationPreference.defaultsFor("buyer-1");

    @Test
    void inAppDeliveryAlwaysSucceeds() {
        AlertDispatcher dispatcher = new AlertDispatcher(List.of(new InAppAlertSender()));

        DeliveryResult result = dispatcher.dispatch(AlertChannel.IN_APP, recipient, "s", "m");

        assertThat(result.status()).isEqualTo(DeliveryStatus.SENT);
    }

    @Test
    void emailIsSkippedWithoutAddressAndSentWithOne() {
        AlertDispatcher dispatcher = new AlertDispatcher(List.of(new EmailAlertSender()));

        assertThat(dispatcher.dispatch(AlertChannel.EMAIL, recipient, "s", "m").status())
                .isEqualTo(DeliveryStatus.SKIPPED);

        recipient.setEmail("buyer@example.com");
        DeliveryResult result = dispatcher.dispatch(AlertChannel.EMAIL, recipient, "s", "m");
        assertThat(result.status()).isEqualTo(DeliveryStatus.SENT);
        assertThat(result.detail()).contains("buyer@example.com");
    }

    @Test
    void senderErrorBecomesFailedResult() {
        EmailAlertSender broken = new EmailAlertSender() {
            @Override
            protected void send(String to, String subject, String body) {
                throw new IllegalStateException("SMTP down");
            }
        };
        recipient.setEmail("buyer@example.com");
        AlertDispatcher dispatcher = new AlertDispatcher(List.of(broken));

        assertThat(dispatcher.dispatch(AlertChannel.EMAIL, recipient, "s", "m").status())
                .isEqualTo(DeliveryStatus.FAILED);
    }

    @Test
    void unknownChannelIsSkipped() {
        AlertDispatcher dispatcher = new AlertDispatcher(List.of());

        assertThat(dispatcher.dispatch(AlertChannel.EMAIL, recipient, "s", "m").status())
                .isEqualTo(DeliveryStatus.SKIPPED);
    }
}
