package com.mecanico.dispatch.util;

import java.math.BigDecimal;
import java.math.RoundingMode;

public final class GeoUtils {

    private static final double EARTH_RADIUS_KM = 6371.0;

    private GeoUtils() {
    }

    public static double distanceKm(double firstLat, double firstLng, double secondLat, double secondLng) {
        double latitudeDelta = Math.toRadians(secondLat - firstLat);
        double longitudeDelta = Math.toRadians(secondLng - firstLng);
        double firstLatitude = Math.toRadians(firstLat);
        double secondLatitude = Math.toRadians(secondLat);

        double a = Math.sin(latitudeDelta / 2) * Math.sin(latitudeDelta / 2)
                + Math.cos(firstLatitude) * Math.cos(secondLatitude)
                * Math.sin(longitudeDelta / 2) * Math.sin(longitudeDelta / 2);

        return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    public static BigDecimal roundedDistanceKm(double distanceKm) {
        return BigDecimal.valueOf(distanceKm).setScale(2, RoundingMode.HALF_UP);
    }

    public static int etaMinutes(double distanceKm, double averageSpeedKmh) {
        if (averageSpeedKmh <= 0) {
            throw new IllegalArgumentException("Average speed must be positive");
        }
        return Math.max(1, (int) Math.ceil(distanceKm / averageSpeedKmh * 60.0));
    }
}
