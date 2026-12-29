package com.mecanico.provider.service;

import com.mecanico.provider.entity.AvailabilitySlot;
import java.util.BitSet;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

final class WeeklySchedule {
    private static final int DAY = 86400;
    private static final int WEEK = 7 * DAY;

    static void validate(List<AvailabilitySlot> slots) {
        BitSet occupied = new BitSet(WEEK);
        for (AvailabilitySlot slot : slots) {
            int day = (slot.getDayOfWeek() - 1) * DAY;
            var open = slot.getOpenTime();
            var close = slot.getCloseTime();
            if (Boolean.TRUE.equals(slot.getAvailable24h()) || (open == null && close == null)) {
                reserve(occupied, day, day + DAY);
                continue;
            }
            if (open == null || close == null || open.equals(close))
                throw new IllegalArgumentException("Les deux horaires doivent être renseignés et distincts.");
            int start = day + open.toSecondOfDay();
            int end = day + close.toSecondOfDay() + (close.isBefore(open) ? DAY : 0);
            reserve(occupied, start, Math.min(WEEK, end));
            if (end > WEEK) reserve(occupied, 0, end - WEEK);
        }
    }

    private static void reserve(BitSet occupied, int start, int end) {
        int next = occupied.nextSetBit(start);
        if (next >= start && next < end)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Deux créneaux se chevauchent.");
        occupied.set(start, end);
    }
}
