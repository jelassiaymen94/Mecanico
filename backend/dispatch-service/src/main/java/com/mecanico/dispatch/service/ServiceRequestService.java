package com.mecanico.dispatch.service;

import com.mecanico.dispatch.dto.PageResponse;
import com.mecanico.dispatch.dto.RouteResult;
import com.mecanico.dispatch.dto.ServiceRequestCreateRequest;
import com.mecanico.dispatch.dto.ServiceRequestResponse;
import com.mecanico.dispatch.dto.ServiceRequestUpdateRequest;
import com.mecanico.dispatch.entity.Assignment;
import com.mecanico.dispatch.entity.Provider;
import com.mecanico.dispatch.entity.ProviderStatus;
import com.mecanico.dispatch.entity.ServiceRequest;
import com.mecanico.dispatch.entity.ServiceRequestStatus;
import com.mecanico.dispatch.exception.ConflictException;
import com.mecanico.dispatch.exception.ResourceNotFoundException;
import com.mecanico.dispatch.repository.ProviderRepository;
import com.mecanico.dispatch.repository.ServiceRequestRepository;
import com.mecanico.dispatch.util.RouteCodec;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
@Transactional
public class ServiceRequestService {

    private final ServiceRequestRepository serviceRequestRepository;
    private final ProviderRepository providerRepository;
    private final RoutingService routingService;
    private final DispatchEmailNotifier dispatchEmailNotifier;

    public ServiceRequestService(
            ServiceRequestRepository serviceRequestRepository,
            ProviderRepository providerRepository,
            RoutingService routingService,
            DispatchEmailNotifier dispatchEmailNotifier
    ) {
        this.serviceRequestRepository = serviceRequestRepository;
        this.providerRepository = providerRepository;
        this.routingService = routingService;
        this.dispatchEmailNotifier = dispatchEmailNotifier;
    }

    public ServiceRequestResponse create(ServiceRequestCreateRequest request) {
        ServiceRequest serviceRequest = new ServiceRequest(
                request.customerId().trim(),
                request.serviceType(),
                request.pickupLabel().trim(),
                request.pickupAddress().trim(),
                request.pickupLat(),
                request.pickupLng(),
                normalizeOptional(request.destination()),
                normalizeOptional(request.vehicle()),
                request.description().trim()
        );
        serviceRequest.setContactEmail(normalizeOptional(request.contactEmail()));
        serviceRequest.setStatus(ServiceRequestStatus.REQUESTED);
        ServiceRequest saved = serviceRequestRepository.save(serviceRequest);
        dispatchEmailNotifier.requestCreated(saved);
        return ServiceRequestResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public ServiceRequestResponse get(Long id) {
        return ServiceRequestResponse.from(findById(id));
    }

    @Transactional(readOnly = true)
    public PageResponse<ServiceRequestResponse> list(
            String customerId,
            ServiceRequestStatus status,
            Long providerId,
            Pageable pageable
    ) {
        Specification<ServiceRequest> specification = (root, query, criteriaBuilder) -> criteriaBuilder.conjunction();

        if (customerId != null && !customerId.isBlank()) {
            specification = specification.and((root, query, criteriaBuilder) ->
                    criteriaBuilder.equal(root.get("customerId"), customerId));
        }
        if (status != null) {
            specification = specification.and((root, query, criteriaBuilder) ->
                    criteriaBuilder.equal(root.get("status"), status));
        }
        if (providerId != null) {
            specification = specification.and((root, query, criteriaBuilder) ->
                    criteriaBuilder.equal(root.get("assignment").get("provider").get("id"), providerId));
        }

        Page<ServiceRequest> page = serviceRequestRepository.findAll(specification, pageable);
        return PageResponse.from(page.map(ServiceRequestResponse::from));
    }

    public ServiceRequestResponse update(Long id, ServiceRequestUpdateRequest request) {
        ServiceRequest serviceRequest = findById(id);
        requireStatus(serviceRequest, ServiceRequestStatus.REQUESTED);

        serviceRequest.setServiceType(request.serviceType());
        serviceRequest.setPickupLabel(request.pickupLabel().trim());
        serviceRequest.setPickupAddress(request.pickupAddress().trim());
        serviceRequest.setPickupLat(request.pickupLat());
        serviceRequest.setPickupLng(request.pickupLng());
        serviceRequest.setDestination(normalizeOptional(request.destination()));
        serviceRequest.setVehicle(normalizeOptional(request.vehicle()));
        serviceRequest.setDescription(request.description().trim());

        return ServiceRequestResponse.from(serviceRequestRepository.save(serviceRequest));
    }

    public ServiceRequestResponse assign(Long id, Long providerId) {
        ServiceRequest serviceRequest = findById(id);
        requireStatus(serviceRequest, ServiceRequestStatus.REQUESTED);

        Provider provider = providerRepository.findById(providerId)
                .orElseThrow(() -> new ResourceNotFoundException("Provider " + providerId + " not found"));

        if (provider.getStatus() != ProviderStatus.AVAILABLE) {
            throw new ConflictException("Provider " + providerId + " is not available");
        }

        RouteResult route = routingService.route(
                provider.getCurrentLat(),
                provider.getCurrentLng(),
                serviceRequest.getPickupLat(),
                serviceRequest.getPickupLng()
        );

        Assignment assignment = new Assignment(
                serviceRequest,
                provider,
                provider.getCurrentLat(),
                provider.getCurrentLng(),
                serviceRequest.getPickupLat(),
                serviceRequest.getPickupLng(),
                route.distanceKm(),
                route.etaMinutes()
        );
        assignment.setRoute(route.source(), RouteCodec.encode(route.points()));

        serviceRequest.setAssignment(assignment);
        serviceRequest.setStatus(ServiceRequestStatus.ASSIGNED);
        provider.setStatus(ProviderStatus.BUSY);
        providerRepository.save(provider);

        return ServiceRequestResponse.from(serviceRequestRepository.save(serviceRequest));
    }

    public ServiceRequestResponse start(Long id) {
        ServiceRequest serviceRequest = findById(id);
        requireStatus(serviceRequest, ServiceRequestStatus.ASSIGNED);

        Assignment assignment = requireAssignment(serviceRequest);
        assignment.markStarted(Instant.now());
        serviceRequest.setStatus(ServiceRequestStatus.EN_ROUTE);

        return ServiceRequestResponse.from(serviceRequestRepository.save(serviceRequest));
    }

    public ServiceRequestResponse arrive(Long id) {
        ServiceRequest serviceRequest = findById(id);
        requireStatus(serviceRequest, ServiceRequestStatus.EN_ROUTE);

        Assignment assignment = requireAssignment(serviceRequest);
        Instant now = Instant.now();
        assignment.markArrived(now);
        assignment.getProvider().updatePosition(serviceRequest.getPickupLat(), serviceRequest.getPickupLng());
        providerRepository.save(assignment.getProvider());
        serviceRequest.setStatus(ServiceRequestStatus.ARRIVED);

        return ServiceRequestResponse.from(serviceRequestRepository.save(serviceRequest));
    }

    public ServiceRequestResponse complete(Long id) {
        ServiceRequest serviceRequest = findById(id);
        requireStatus(serviceRequest, ServiceRequestStatus.ARRIVED);

        serviceRequest.setStatus(ServiceRequestStatus.COMPLETED);
        releaseProvider(serviceRequest);

        return ServiceRequestResponse.from(serviceRequestRepository.save(serviceRequest));
    }

    public ServiceRequestResponse cancel(Long id) {
        ServiceRequest serviceRequest = findById(id);

        if (serviceRequest.getStatus() == ServiceRequestStatus.COMPLETED
                || serviceRequest.getStatus() == ServiceRequestStatus.CANCELLED) {
            throw new ConflictException("Service request " + id + " is already " + serviceRequest.getStatus());
        }

        serviceRequest.setStatus(ServiceRequestStatus.CANCELLED);
        releaseProvider(serviceRequest);

        return ServiceRequestResponse.from(serviceRequestRepository.save(serviceRequest));
    }

    public void delete(Long id) {
        ServiceRequest serviceRequest = findById(id);

        if (serviceRequest.getStatus() != ServiceRequestStatus.REQUESTED
                && serviceRequest.getStatus() != ServiceRequestStatus.CANCELLED) {
            throw new ConflictException("Only requested or cancelled service requests can be deleted");
        }

        serviceRequestRepository.delete(serviceRequest);
    }

    private ServiceRequest findById(Long id) {
        return serviceRequestRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Service request " + id + " not found"));
    }

    private Assignment requireAssignment(ServiceRequest serviceRequest) {
        if (serviceRequest.getAssignment() == null) {
            throw new ConflictException("Service request " + serviceRequest.getId() + " has no assignment");
        }
        return serviceRequest.getAssignment();
    }

    private void requireStatus(ServiceRequest serviceRequest, ServiceRequestStatus expected) {
        if (serviceRequest.getStatus() != expected) {
            throw new ConflictException(
                    "Service request " + serviceRequest.getId() + " must be " + expected
                            + " but is " + serviceRequest.getStatus()
            );
        }
    }

    private void releaseProvider(ServiceRequest serviceRequest) {
        Assignment assignment = serviceRequest.getAssignment();
        if (assignment != null && assignment.getProvider().getStatus() == ProviderStatus.BUSY) {
            assignment.getProvider().setStatus(ProviderStatus.AVAILABLE);
            providerRepository.save(assignment.getProvider());
        }
    }

    private String normalizeOptional(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
