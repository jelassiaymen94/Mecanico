package com.mecanico.dispatch.service;

import com.mecanico.dispatch.dto.RoutePoint;
import com.mecanico.dispatch.dto.TrackingUpdate;
import com.mecanico.dispatch.entity.Assignment;
import com.mecanico.dispatch.entity.Provider;
import com.mecanico.dispatch.entity.ProviderStatus;
import com.mecanico.dispatch.entity.ServiceRequest;
import com.mecanico.dispatch.entity.ServiceRequestStatus;
import com.mecanico.dispatch.entity.ServiceType;
import com.mecanico.dispatch.repository.ServiceRequestRepository;
import com.mecanico.dispatch.util.RouteCodec;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TrackingServiceTest {

    @Mock
    private ServiceRequestRepository serviceRequestRepository;

    @Mock
    private TrackingSseService trackingSseService;

    private TrackingService trackingService;

    @BeforeEach
    void setUp() {
        trackingService = new TrackingService(serviceRequestRepository, trackingSseService, 30.0);
    }

    @Test
    void advanceShouldMoveProviderAlongStoredRoadGeometry() {
        // L-shaped route: north first (lat 36.80 -> 36.82 at lng 10.18), then east (lng 10.18 -> 10.20).
        List<RoutePoint> road = List.of(
                new RoutePoint(36.80, 10.18),
                new RoutePoint(36.82, 10.18),
                new RoutePoint(36.82, 10.20)
        );
        ServiceRequest request = activeRequest(road, 4, Instant.now().minusMillis(15_000));
        Assignment assignment = request.getAssignment();
        when(serviceRequestRepository.findByStatus(ServiceRequestStatus.EN_ROUTE)).thenReturn(List.of(request));
        when(serviceRequestRepository.save(any(ServiceRequest.class))).thenAnswer(invocation -> invocation.getArgument(0));

        trackingService.advanceActiveAssignments();

        // 50% of the route length is still on the first (northbound) segment.
        assertThat(assignment.getProgressPercent()).isEqualTo(50);
        assertThat(assignment.getCurrentLng()).isCloseTo(10.18, within(0.0005));
        assertThat(assignment.getCurrentLat()).isBetween(36.817, 36.819);
        assertThat(assignment.getEtaMinutes()).isEqualTo(2);
        assertThat(assignment.getProvider().getCurrentLat()).isCloseTo(assignment.getCurrentLat(), within(0.000001));
        assertThat(assignment.getProvider().getCurrentLng()).isCloseTo(10.18, within(0.0005));

        ArgumentCaptor<TrackingUpdate> updateCaptor = ArgumentCaptor.forClass(TrackingUpdate.class);
        verify(trackingSseService).publish(updateCaptor.capture());
        assertThat(updateCaptor.getValue().progressPercent()).isEqualTo(50);
    }

    @Test
    void advanceShouldArriveAfterSimulationDuration() {
        List<RoutePoint> road = List.of(
                new RoutePoint(36.80, 10.18),
                new RoutePoint(36.82, 10.18),
                new RoutePoint(36.82, 10.20)
        );
        ServiceRequest request = activeRequest(road, 4, Instant.now().minusSeconds(40));
        Assignment assignment = request.getAssignment();
        when(serviceRequestRepository.findByStatus(ServiceRequestStatus.EN_ROUTE)).thenReturn(List.of(request));
        when(serviceRequestRepository.save(any(ServiceRequest.class))).thenAnswer(invocation -> invocation.getArgument(0));

        trackingService.advanceActiveAssignments();

        assertThat(request.getStatus()).isEqualTo(ServiceRequestStatus.ARRIVED);
        assertThat(assignment.getProgressPercent()).isEqualTo(100);
        assertThat(assignment.getEtaMinutes()).isZero();
        assertThat(assignment.getCurrentLat()).isEqualTo(36.82);
        assertThat(assignment.getCurrentLng()).isEqualTo(10.20);
        assertThat(assignment.getProvider().getCurrentLat()).isEqualTo(36.82);
        assertThat(assignment.getProvider().getCurrentLng()).isEqualTo(10.20);
    }

    @Test
    void advanceShouldKeepLinearFallbackWhenNoGeometry() {
        ServiceRequest request = activeRequest(List.of(), 4, Instant.now().minusMillis(15_000));
        Assignment assignment = request.getAssignment();
        when(serviceRequestRepository.findByStatus(ServiceRequestStatus.EN_ROUTE)).thenReturn(List.of(request));
        when(serviceRequestRepository.save(any(ServiceRequest.class))).thenAnswer(invocation -> invocation.getArgument(0));

        trackingService.advanceActiveAssignments();

        assertThat(assignment.getCurrentLat()).isCloseTo(36.81, within(0.0005));
        assertThat(assignment.getCurrentLng()).isCloseTo(10.19, within(0.0005));
    }

    private ServiceRequest activeRequest(List<RoutePoint> route, int initialEtaMinutes, Instant startedAt) {
        Provider provider = new Provider(
                "Karim Assistance",
                "+216 70 000 100",
                "Tow truck",
                new BigDecimal("4.8"),
                ProviderStatus.BUSY,
                36.80,
                10.18
        );
        ServiceRequest request = new ServiceRequest(
                "customer-1",
                ServiceType.TOWING,
                "Tunis centre",
                "Avenue Habib Bourguiba, Tunis",
                36.82,
                10.20,
                "Garage",
                "Clio 3",
                "Engine does not start anymore"
        );
        request.setStatus(ServiceRequestStatus.EN_ROUTE);

        Assignment assignment = new Assignment(
                request,
                provider,
                36.80,
                10.18,
                36.82,
                10.20,
                new BigDecimal("4.00"),
                initialEtaMinutes
        );
        if (!route.isEmpty()) {
            assignment.setRoute("OSRM", RouteCodec.encode(route));
        }
        assignment.markStarted(startedAt);
        request.setAssignment(assignment);
        return request;
    }
}
