package com.mecanico.dispatch.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "assignment")
public class Assignment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "service_request_id", nullable = false, unique = true)
    private ServiceRequest serviceRequest;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "provider_id", nullable = false)
    private Provider provider;

    @Column(name = "start_lat", nullable = false)
    private double startLat;

    @Column(name = "start_lng", nullable = false)
    private double startLng;

    @Column(name = "target_lat", nullable = false)
    private double targetLat;

    @Column(name = "target_lng", nullable = false)
    private double targetLng;

    @Column(name = "current_lat", nullable = false)
    private double currentLat;

    @Column(name = "current_lng", nullable = false)
    private double currentLng;

    @Column(name = "routing_source", length = 30)
    private String routingSource;

    @Column(name = "route_geometry", columnDefinition = "TEXT")
    private String routeGeometry;

    @Column(name = "distance_km", nullable = false, precision = 8, scale = 2)
    private BigDecimal distanceKm;

    @Column(name = "eta_minutes", nullable = false)
    private int etaMinutes;

    @Column(name = "initial_eta_minutes")
    private Integer initialEtaMinutes;

    @Column(name = "progress_percent", nullable = false)
    private int progressPercent;

    @Column(name = "assigned_at", nullable = false)
    private Instant assignedAt;

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @OneToMany(mappedBy = "assignment", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<TrackingEvent> trackingEvents = new ArrayList<>();

    protected Assignment() {
    }

    public Assignment(
            ServiceRequest serviceRequest,
            Provider provider,
            double startLat,
            double startLng,
            double targetLat,
            double targetLng,
            BigDecimal distanceKm,
            int etaMinutes
    ) {
        this.serviceRequest = serviceRequest;
        this.provider = provider;
        this.startLat = startLat;
        this.startLng = startLng;
        this.targetLat = targetLat;
        this.targetLng = targetLng;
        this.currentLat = startLat;
        this.currentLng = startLng;
        this.distanceKm = distanceKm;
        this.etaMinutes = etaMinutes;
        this.initialEtaMinutes = etaMinutes;
        this.progressPercent = 0;
        this.assignedAt = Instant.now();
        this.updatedAt = this.assignedAt;
    }

    public Long getId() {
        return id;
    }

    public ServiceRequest getServiceRequest() {
        return serviceRequest;
    }

    public void setServiceRequest(ServiceRequest serviceRequest) {
        this.serviceRequest = serviceRequest;
    }

    public Provider getProvider() {
        return provider;
    }

    public double getStartLat() {
        return startLat;
    }

    public double getStartLng() {
        return startLng;
    }

    public double getTargetLat() {
        return targetLat;
    }

    public double getTargetLng() {
        return targetLng;
    }

    public double getCurrentLat() {
        return currentLat;
    }

    public double getCurrentLng() {
        return currentLng;
    }

    public String getRoutingSource() {
        return routingSource;
    }

    public String getRouteGeometry() {
        return routeGeometry;
    }

    public void setRoute(String routingSource, String routeGeometry) {
        this.routingSource = routingSource;
        this.routeGeometry = routeGeometry;
    }

    public BigDecimal getDistanceKm() {
        return distanceKm;
    }

    public int getEtaMinutes() {
        return etaMinutes;
    }

    public int getInitialEtaMinutes() {
        return initialEtaMinutes == null || initialEtaMinutes <= 0 ? etaMinutes : initialEtaMinutes;
    }

    public int getProgressPercent() {
        return progressPercent;
    }

    public Instant getAssignedAt() {
        return assignedAt;
    }

    public Instant getStartedAt() {
        return startedAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public List<TrackingEvent> getTrackingEvents() {
        return trackingEvents;
    }

    public void markStarted(Instant startedAt) {
        this.startedAt = startedAt;
        this.updatedAt = startedAt;
    }

    public void updateProgress(double latitude, double longitude, int progressPercent, int etaMinutes, Instant at) {
        this.currentLat = latitude;
        this.currentLng = longitude;
        this.progressPercent = progressPercent;
        this.etaMinutes = etaMinutes;
        this.updatedAt = at;
    }

    public void markArrived(Instant at) {
        this.currentLat = targetLat;
        this.currentLng = targetLng;
        this.progressPercent = 100;
        this.etaMinutes = 0;
        this.updatedAt = at;
    }

    public void addTrackingEvent(TrackingEvent event) {
        trackingEvents.add(event);
        event.setAssignment(this);
    }
}
