package com.mecanico.provider.service;

import com.mecanico.provider.entity.AvailabilitySlot;
import com.mecanico.provider.entity.Provider;
import java.time.LocalDateTime;
import java.time.LocalTime;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ProviderHoursTest {
    @Test
    void rejectsSundayOvernightOverlapButAcceptsAdjacentMondayShift() {
        var sunday = new AvailabilitySlot(7, LocalTime.of(20, 0), LocalTime.of(4, 0), false);
        var monday = new AvailabilitySlot(1, LocalTime.of(3, 0), LocalTime.of(8, 0), false);
        var conflict = assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> WeeklySchedule.validate(java.util.List.of(sunday, monday)));
        assertEquals(409, conflict.getStatusCode().value());
        monday.setOpenTime(LocalTime.of(4, 0));
        assertDoesNotThrow(() -> WeeklySchedule.validate(java.util.List.of(sunday, monday)));
    }

    @Test
    void overnightShiftEndsAtClosingTimeAndRespectsExceptionalClosure() {
        Provider provider = new Provider();
        provider.addAvailabilitySlot(new AvailabilitySlot(1, LocalTime.of(20, 0), LocalTime.of(4, 0), false));
        var tuesday = LocalDateTime.parse("2026-12-29T03:59");
        assertTrue(ProviderService.openSlot(provider, tuesday).isPresent());
        assertTrue(ProviderService.openSlot(provider, tuesday.plusMinutes(1)).isEmpty());
        provider.getClosedDates().add(tuesday.toLocalDate());
        assertTrue(ProviderService.openSlot(provider, tuesday).isEmpty());
    }
}
