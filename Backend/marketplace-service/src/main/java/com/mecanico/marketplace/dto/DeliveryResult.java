package com.mecanico.marketplace.dto;

import com.mecanico.marketplace.entity.AlertChannel;
import com.mecanico.marketplace.entity.DeliveryStatus;

/**
 * Outcome of delivering one message on one channel.
 */
public record DeliveryResult(AlertChannel channel, DeliveryStatus status, String detail) {
}
