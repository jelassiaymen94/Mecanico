package com.mecanico.dispatch.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "tracking_event")
public class TrackingEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "assignment_id", nullable = false)
    private Assignment assignment;

    @Column(nullable = false)
    private double latitude;

    @Column(nullable = false)
    private double longitude;

    @Column(name = "progress_percent", nullable = false)
    private int progressPercent;

    @Column(name = "eta_minutes", nullable = false)
    private int etaMinutes;

    @Column(name = "recorded_at", nullable = false)
    private Instant recordedAt;

    protected TrackingEvent() {
    }

    public TrackingEvent(double latitude, double longitude, int progressPercent, int etaMinutes, Instant recordedAt) {
        this.latitude = latitude;
        this.longitude = longitude;
        this.progressPercent = progressPercent;
        this.etaMinutes = etaMinutes;
        this.recordedAt = recordedAt;
    }

    public Long getId() {
        return id;
    }

    public Assignment getAssignment() {
        return assignment;
    }

    public void setAssignment(Assignment assignment) {
        this.assignment = assignment;
    }

    public double getLatitude() {
        return latitude;
    }

    public double getLongitude() {
        return longitude;
    }

    public int getProgressPercent() {
        return progressPercent;
    }

    public int getEtaMinutes() {
        return etaMinutes;
    }

    public Instant getRecordedAt() {
        return recordedAt;
    }
}
