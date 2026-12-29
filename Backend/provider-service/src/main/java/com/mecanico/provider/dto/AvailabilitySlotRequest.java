package com.mecanico.provider.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.time.LocalTime;

public class AvailabilitySlotRequest {

    private Long id;

    @NotNull(message = "Le jour de la semaine est obligatoire (1-7)")
    @Min(1)
    @Max(7)
    private Integer dayOfWeek;

    private LocalTime openTime;
    private LocalTime closeTime;
    private Boolean available24h;

    public AvailabilitySlotRequest() {
    }

    @jakarta.validation.constraints.AssertTrue(message = "Indiquez deux heures distinctes ou laissez les deux champs vides.")
    public boolean isTimeRangeValid() {
        return (openTime == null && closeTime == null)
                || (openTime != null && closeTime != null && !openTime.equals(closeTime));
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Integer getDayOfWeek() {
        return dayOfWeek;
    }

    public void setDayOfWeek(Integer dayOfWeek) {
        this.dayOfWeek = dayOfWeek;
    }

    public LocalTime getOpenTime() {
        return openTime;
    }

    public void setOpenTime(LocalTime openTime) {
        this.openTime = openTime;
    }

    public LocalTime getCloseTime() {
        return closeTime;
    }

    public void setCloseTime(LocalTime closeTime) {
        this.closeTime = closeTime;
    }

    public Boolean getAvailable24h() {
        return available24h;
    }

    public void setAvailable24h(Boolean available24h) {
        this.available24h = available24h;
    }
}
