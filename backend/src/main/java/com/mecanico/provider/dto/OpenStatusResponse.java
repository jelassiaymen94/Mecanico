package com.mecanico.provider.dto;

import java.time.LocalTime;

public class OpenStatusResponse {

    private Long providerId;
    private boolean openNow;
    private boolean available24h;
    private Integer currentDayOfWeek;
    private LocalTime currentTime;
    private String message;

    public OpenStatusResponse() {
    }

    public OpenStatusResponse(Long providerId, boolean openNow, boolean available24h, Integer currentDayOfWeek, LocalTime currentTime, String message) {
        this.providerId = providerId;
        this.openNow = openNow;
        this.available24h = available24h;
        this.currentDayOfWeek = currentDayOfWeek;
        this.currentTime = currentTime;
        this.message = message;
    }

    public Long getProviderId() {
        return providerId;
    }

    public void setProviderId(Long providerId) {
        this.providerId = providerId;
    }

    public boolean isOpenNow() {
        return openNow;
    }

    public void setOpenNow(boolean openNow) {
        this.openNow = openNow;
    }

    public boolean isAvailable24h() {
        return available24h;
    }

    public void setAvailable24h(boolean available24h) {
        this.available24h = available24h;
    }

    public Integer getCurrentDayOfWeek() {
        return currentDayOfWeek;
    }

    public void setCurrentDayOfWeek(Integer currentDayOfWeek) {
        this.currentDayOfWeek = currentDayOfWeek;
    }

    public LocalTime getCurrentTime() {
        return currentTime;
    }

    public void setCurrentTime(LocalTime currentTime) {
        this.currentTime = currentTime;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }
}
