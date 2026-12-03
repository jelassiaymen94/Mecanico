package com.mecanico.dispatch.service;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(
        name = "app.tracking.simulation-enabled",
        havingValue = "true",
        matchIfMissing = true
)
public class TrackingSimulationJob {

    private final TrackingService trackingService;

    public TrackingSimulationJob(TrackingService trackingService) {
        this.trackingService = trackingService;
    }

    @Scheduled(fixedDelayString = "${app.tracking.tick-ms:1500}")
    public void advanceTracking() {
        trackingService.advanceActiveAssignments();
    }
}
