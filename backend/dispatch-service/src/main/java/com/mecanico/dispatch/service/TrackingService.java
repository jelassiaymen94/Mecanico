package com.mecanico.dispatch.service;

import com.mecanico.dispatch.dto.TrackingUpdate;
import com.mecanico.dispatch.entity.Assignment;
import com.mecanico.dispatch.entity.ServiceRequest;
import com.mecanico.dispatch.entity.ServiceRequestStatus;
import com.mecanico.dispatch.entity.TrackingEvent;
import com.mecanico.dispatch.exception.ConflictException;
import com.mecanico.dispatch.exception.ResourceNotFoundException;
import com.mecanico.dispatch.repository.ServiceRequestRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

@Service
public class TrackingService {

    private final ServiceRequestRepository serviceRequestRepository;
    private final TrackingSseService trackingSseService;
    private final double simulationDurationSeconds;

    public TrackingService(
            ServiceRequestRepository serviceRequestRepository,
            TrackingSseService trackingSseService,
            @Value("${app.tracking.simulation-duration-seconds:30}") double simulationDurationSeconds
    ) {
        this.serviceRequestRepository = serviceRequestRepository;
        this.trackingSseService = trackingSseService;
        this.simulationDurationSeconds = simulationDurationSeconds;
    }

    @Transactional(readOnly = true)
    public TrackingUpdate getSnapshot(Long requestId) {
        ServiceRequest serviceRequest = findById(requestId);
        return TrackingUpdate.from(serviceRequest, requireAssignment(serviceRequest));
    }

    @Transactional(readOnly = true)
    public SseEmitter subscribe(Long requestId) {
        ServiceRequest serviceRequest = findById(requestId);
        Assignment assignment = requireAssignment(serviceRequest);
        return trackingSseService.subscribe(requestId, TrackingUpdate.from(serviceRequest, assignment));
    }

    @Transactional
    public void advanceActiveAssignments() {
        List<ServiceRequest> activeRequests = serviceRequestRepository.findByStatus(ServiceRequestStatus.EN_ROUTE);
        Instant now = Instant.now();

        for (ServiceRequest serviceRequest : activeRequests) {
            advance(serviceRequest, now);
        }
    }

    private void advance(ServiceRequest serviceRequest, Instant now) {
        Assignment assignment = serviceRequest.getAssignment();
        if (assignment == null || assignment.getStartedAt() == null) {
            return;
        }

        long elapsedMillis = Math.max(0, Duration.between(assignment.getStartedAt(), now).toMillis());
        double totalMillis = Math.max(1000.0, simulationDurationSeconds * 1000.0);
        int progressPercent = (int) Math.min(100, Math.floor(elapsedMillis / totalMillis * 100.0));
        progressPercent = Math.max(progressPercent, assignment.getProgressPercent());

        if (progressPercent >= 100) {
            assignment.markArrived(now);
            serviceRequest.setStatus(ServiceRequestStatus.ARRIVED);
            assignment.getProvider().updatePosition(assignment.getTargetLat(), assignment.getTargetLng());
        } else {
            double fraction = progressPercent / 100.0;
            double latitude = assignment.getStartLat()
                    + (assignment.getTargetLat() - assignment.getStartLat()) * fraction;
            double longitude = assignment.getStartLng()
                    + (assignment.getTargetLng() - assignment.getStartLng()) * fraction;
            int etaMinutes = Math.max(1, (int) Math.ceil(assignment.getEtaMinutes() * (1.0 - fraction)));

            assignment.updateProgress(latitude, longitude, progressPercent, etaMinutes, now);
            assignment.getProvider().updatePosition(latitude, longitude);
        }

        TrackingEvent event = new TrackingEvent(
                assignment.getCurrentLat(),
                assignment.getCurrentLng(),
                assignment.getProgressPercent(),
                assignment.getEtaMinutes(),
                now
        );
        assignment.addTrackingEvent(event);
        serviceRequestRepository.save(serviceRequest);
        trackingSseService.publish(TrackingUpdate.from(serviceRequest, assignment));
    }

    private ServiceRequest findById(Long requestId) {
        return serviceRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Service request " + requestId + " not found"));
    }

    private Assignment requireAssignment(ServiceRequest serviceRequest) {
        if (serviceRequest.getAssignment() == null) {
            throw new ConflictException("Service request " + serviceRequest.getId() + " has no assignment");
        }
        return serviceRequest.getAssignment();
    }
}
