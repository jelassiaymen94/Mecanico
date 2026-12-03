package com.mecanico.marketplace.entity;

/**
 * Kinds of price alerts produced when a watched listing changes price.
 */
public enum AlertType {
    /** The price went down by at least the user's minimum change threshold. */
    PRICE_DROP,
    /** The price went up by at least the user's minimum change threshold. */
    PRICE_INCREASE,
    /** The price crossed below (or reached) the target price set on the watch. */
    TARGET_PRICE_REACHED
}
