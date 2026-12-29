package com.mecanico.dispatch.service;

import com.mecanico.dispatch.dto.RoutePoint;
import com.mecanico.dispatch.dto.TrackingUpdate;
import com.mecanico.dispatch.entity.Assignment;
import com.mecanico.dispatch.entity.ServiceRequest;
import com.mecanico.dispatch.entity.ServiceRequestStatus;
import com.mecanico.dispatch.entity.TrackingEvent;
import com.mecanico.dispatch.exception.ConflictException;
import com.mecanico.dispatch.exception.ResourceNotFoundException;
import com.mecanico.dispatch.repository.ServiceRequestRepository;
import com.mecanico.dispatch.util.GeoUtils;
import com.mecanico.dispatch.util.RouteCodec;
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
        double fraction = Math.min(1.0, elapsedMillis / totalMillis);
        int progressPercent = (int) Math.min(100, Math.floor(fraction * 100.0));
        progressPercent = Math.max(progressPercent, assignment.getProgressPercent());

        if (fraction >= 1.0) {
            assignment.markArrived(now);
            serviceRequest.setStatus(ServiceRequestStatus.ARRIVED);
            assignment.getProvider().updatePosition(assignment.getTargetLat(), assignment.getTargetLng());
        } else {
            // Follow the stored road geometry (provider -> pickup) instead of a straight line.
            RoutePoint position = positionAlongRoute(assignment, fraction);
            int etaMinutes = Math.max(1, (int) Math.ceil(assignment.getInitialEtaMinutes() * (1.0 - fraction)));

            assignment.updateProgress(position.lat(), position.lng(), progressPercent, etaMinutes, now);
            assignment.getProvider().updatePosition(position.lat(), position.lng());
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

    private RoutePoint positionAlongRoute(Assignment assignment, double fraction) {
        List<RoutePoint> route = RouteCodec.decode(assignment.getRouteGeometry());
        if (route.size() < 2) {
            // Legacy assignment without geometry: linear interpolation between start and target.
            return new RoutePoint(
                    assignment.getStartLat() + (assignment.getTargetLat() - assignment.getStartLat()) * fraction,
                    assignment.getStartLng() + (assignment.getTargetLng() - assignment.getStartLng()) * fraction
            );
        }

        double[] segmentLengths = new double[route.size() - 1];
        double totalLengthKm = 0.0;
        for (int index = 0; index < route.size() - 1; index++) {
            RoutePoint from = route.get(index);
            RoutePoint to = route.get(index + 1);
            segmentLengths[index] = GeoUtils.distanceKm(from.lat(), from.lng(), to.lat(), to.lng());
            totalLengthKm += segmentLengths[index];
        }
        if (totalLengthKm <= 0.0) {
            return route.get(route.size() - 1);
        }

        double targetKm = totalLengthKm * fraction;
        double travelledKm = 0.0;
        for (int index = 0; index < segmentLengths.length; index++) {
            if (travelledKm + segmentLengths[index] >= targetKm) {
                double ratio = segmentLengths[index] <= 0.0
                        ? 0.0
                        : (targetKm - travelledKm) / segmentLengths[index];
                RoutePoint from = route.get(index);
                RoutePoint to = route.get(index + 1);
                return new RoutePoint(
                        from.lat() + (to.lat() - from.lat()) * ratio,
                        from.lng() + (to.lng() - from.lng()) * ratio
                );
            }
            travelledKm += segmentLengths[index];
        }
        return route.get(route.size() - 1);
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
