package com.mecanico.dispatch.service;

import com.mecanico.dispatch.dto.RoutePoint;
import com.mecanico.dispatch.dto.RouteResult;
import com.mecanico.dispatch.dto.ServiceRequestCreateRequest;
import com.mecanico.dispatch.dto.ServiceRequestResponse;
import com.mecanico.dispatch.entity.Assignment;
import com.mecanico.dispatch.entity.Provider;
import com.mecanico.dispatch.entity.ProviderStatus;
import com.mecanico.dispatch.entity.ServiceRequest;
import com.mecanico.dispatch.entity.ServiceRequestStatus;
import com.mecanico.dispatch.entity.ServiceType;
import com.mecanico.dispatch.exception.ConflictException;
import com.mecanico.dispatch.repository.ProviderRepository;
import com.mecanico.dispatch.repository.ServiceRequestRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ServiceRequestServiceTest {

    @Mock
    private ServiceRequestRepository serviceRequestRepository;

    @Mock
    private ProviderRepository providerRepository;

    @Mock
    private RoutingService routingService;

    @Mock
    private DispatchEmailNotifier dispatchEmailNotifier;

    private ServiceRequestService serviceRequestService;

    @BeforeEach
    void setUp() {
        serviceRequestService = new ServiceRequestService(
                serviceRequestRepository,
                providerRepository,
                routingService,
                dispatchEmailNotifier
        );
    }

    @Test
    void createShouldStoreContactEmailAndSendConfirmation() {
        ServiceRequestCreateRequest request = new ServiceRequestCreateRequest(
                "customer-1",
                "customer@mecanico.tn",
                ServiceType.TOWING,
                "Tunis centre",
                "Avenue Habib Bourguiba, Tunis",
                36.8065,
                10.1815,
                "Garage",
                "Clio 3",
                "Engine does not start anymore"
        );
        when(serviceRequestRepository.save(any(ServiceRequest.class))).thenAnswer(invocation -> {
            ServiceRequest saved = invocation.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", 12L);
            return saved;
        });

        ServiceRequestResponse response = serviceRequestService.create(request);

        assertThat(response.id()).isEqualTo(12L);
        assertThat(response.contactEmail()).isEqualTo("customer@mecanico.tn");
        assertThat(response.status()).isEqualTo(ServiceRequestStatus.REQUESTED);

        ArgumentCaptor<ServiceRequest> captor = ArgumentCaptor.forClass(ServiceRequest.class);
        verify(dispatchEmailNotifier).requestCreated(captor.capture());
        assertThat(captor.getValue().getContactEmail()).isEqualTo("customer@mecanico.tn");
    }

    @Test
    void assignShouldStoreRoadRouteAndMarkProviderBusy() {
        ServiceRequest serviceRequest = serviceRequest(10L, ServiceRequestStatus.REQUESTED);
        Provider provider = provider(1L, ProviderStatus.AVAILABLE);
        RouteResult roadRoute = new RouteResult(
                List.of(
                        new RoutePoint(36.8105, 10.1875),
                        new RoutePoint(36.8080, 10.1850),
                        new RoutePoint(36.8065, 10.1815)
                ),
                new BigDecimal("1.25"),
                3,
                "OSRM"
        );

        when(serviceRequestRepository.findById(10L)).thenReturn(Optional.of(serviceRequest));
        when(providerRepository.findById(1L)).thenReturn(Optional.of(provider));
        when(routingService.route(
                provider.getCurrentLat(),
                provider.getCurrentLng(),
                serviceRequest.getPickupLat(),
                serviceRequest.getPickupLng()
        )).thenReturn(roadRoute);
        when(providerRepository.save(provider)).thenReturn(provider);
        when(serviceRequestRepository.save(serviceRequest)).thenReturn(serviceRequest);

        ServiceRequestResponse response = serviceRequestService.assign(10L, 1L);

        assertThat(response.status()).isEqualTo(ServiceRequestStatus.ASSIGNED);
        assertThat(response.assignment()).isNotNull();
        assertThat(response.assignment().provider().id()).isEqualTo(1L);
        assertThat(response.assignment().distanceKm()).isEqualByComparingTo("1.25");
        assertThat(response.assignment().etaMinutes()).isEqualTo(3);
        assertThat(response.assignment().routingSource()).isEqualTo("OSRM");
        assertThat(response.assignment().route()).hasSize(3);
        assertThat(response.assignment().route().get(1).lat()).isEqualTo(36.8080);
        assertThat(provider.getStatus()).isEqualTo(ProviderStatus.BUSY);
        verify(providerRepository).save(provider);
    }

    @Test
    void assignShouldRejectUnavailableProvider() {
        ServiceRequest serviceRequest = serviceRequest(10L, ServiceRequestStatus.REQUESTED);
        Provider provider = provider(1L, ProviderStatus.BUSY);

        when(serviceRequestRepository.findById(10L)).thenReturn(Optional.of(serviceRequest));
        when(providerRepository.findById(1L)).thenReturn(Optional.of(provider));

        assertThatThrownBy(() -> serviceRequestService.assign(10L, 1L))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("not available");

        assertThat(serviceRequest.getStatus()).isEqualTo(ServiceRequestStatus.REQUESTED);
        assertThat(serviceRequest.getAssignment()).isNull();
    }

    @Test
    void completeShouldReleaseProvider() {
        Provider provider = provider(1L, ProviderStatus.BUSY);
        ServiceRequest serviceRequest = serviceRequest(10L, ServiceRequestStatus.ARRIVED);
        Assignment assignment = new Assignment(
                serviceRequest,
                provider,
                provider.getCurrentLat(),
                provider.getCurrentLng(),
                serviceRequest.getPickupLat(),
                serviceRequest.getPickupLng(),
                new BigDecimal("2.00"),
                4
        );
        serviceRequest.setAssignment(assignment);

        when(serviceRequestRepository.findById(10L)).thenReturn(Optional.of(serviceRequest));
        when(providerRepository.save(provider)).thenReturn(provider);
        when(serviceRequestRepository.save(serviceRequest)).thenReturn(serviceRequest);

        ServiceRequestResponse response = serviceRequestService.complete(10L);

        assertThat(response.status()).isEqualTo(ServiceRequestStatus.COMPLETED);
        assertThat(provider.getStatus()).isEqualTo(ProviderStatus.AVAILABLE);
    }

    @Test
    void cancelShouldRejectCompletedRequest() {
        ServiceRequest serviceRequest = serviceRequest(10L, ServiceRequestStatus.COMPLETED);
        when(serviceRequestRepository.findById(10L)).thenReturn(Optional.of(serviceRequest));

        assertThatThrownBy(() -> serviceRequestService.cancel(10L))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("already");
    }

    private ServiceRequest serviceRequest(Long id, ServiceRequestStatus status) {
        ServiceRequest serviceRequest = new ServiceRequest(
                "customer-1",
                ServiceType.TOWING,
                "Tunis centre",
                "Avenue Habib Bourguiba, Tunis",
                36.8065,
                10.1815,
                "Garage",
                "Clio 3",
                "Engine does not start anymore"
        );
        serviceRequest.setStatus(status);
        ReflectionTestUtils.setField(serviceRequest, "id", id);
        return serviceRequest;
    }

    private Provider provider(Long id, ProviderStatus status) {
        Provider provider = new Provider(
                "Karim Assistance",
                "+216 70 000 100",
                "Tow truck",
                new BigDecimal("4.8"),
                status,
                36.8105,
                10.1875
        );
        ReflectionTestUtils.setField(provider, "id", id);
        return provider;
    }
}
