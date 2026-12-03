package com.mecanico.marketplace.dto;

import com.mecanico.marketplace.entity.Listing;
import com.mecanico.marketplace.entity.PriceWatch;

import java.math.BigDecimal;
import java.time.Instant;

public record PriceWatchResponse(
        Long id,
        String userId,
        Long listingId,
        String listingTitle,
        BigDecimal currentPrice,
        BigDecimal targetPrice,
        Instant createdAt
) {
    public static PriceWatchResponse from(PriceWatch watch, Listing listing) {
        return new PriceWatchResponse(
                watch.getId(),
                watch.getUserId(),
                watch.getListingId(),
                listing != null ? listing.getTitle() : null,
                listing != null ? listing.getPrice() : null,
                watch.getTargetPrice(),
                watch.getCreatedAt()
        );
    }
}
