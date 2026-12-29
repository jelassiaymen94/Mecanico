package com.autoplatform.requestservice.service;

import com.autoplatform.requestservice.dto.ChangeStatusDto;
import com.autoplatform.requestservice.dto.CreateRequestDto;
import com.autoplatform.requestservice.dto.RequestDetailsDto;
import com.autoplatform.requestservice.dto.RequestStatusHistoryDto;
import com.autoplatform.requestservice.dto.RequestSummaryDto;
import com.autoplatform.requestservice.dto.UpdateRequestDto;
import com.autoplatform.requestservice.entity.RequestCategory;
import com.autoplatform.requestservice.entity.RequestPriority;
import com.autoplatform.requestservice.entity.RequestStatus;
import com.autoplatform.requestservice.entity.RequestStatusHistory;
import com.autoplatform.requestservice.entity.ServiceRequest;
import com.autoplatform.requestservice.exception.InvalidStatusTransitionException;
import com.autoplatform.requestservice.exception.RequestConflictException;
import com.autoplatform.requestservice.exception.ResourceNotFoundException;
import com.autoplatform.requestservice.repository.ServiceRequestRepository;
import java.time.LocalDateTime;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ServiceRequestService {

    private final ServiceRequestRepository repository;

    public ServiceRequestService(ServiceRequestRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public RequestDetailsDto create(CreateRequestDto dto) {
        ServiceRequest request = new ServiceRequest();
        request.setCustomerId(dto.customerId());
        request.setVehicleId(dto.vehicleId());
        request.setProviderId(dto.providerId());
        request.setPartId(dto.partId());
        request.setTitle(dto.title());
        request.setDescription(dto.description());
        request.setCategory(dto.category());
        request.setPriority(dto.priority() == null ? RequestPriority.NORMAL : dto.priority());
        request.setCity(dto.city());
        request.setAddress(dto.address());
        request.setScheduledAt(dto.scheduledAt());
        request.setStatus(RequestStatus.CREATED);
        request.addHistory(newHistory(null, RequestStatus.CREATED, "system", "Request created"));
        return toDetails(repository.save(request));
    }

    @Transactional(readOnly = true)
    public Page<RequestSummaryDto> findFiltered(
            RequestStatus status,
            RequestCategory category,
            String customerId,
            Long vehicleId,
            Pageable pageable) {
        return repository.findFiltered(status, category, customerId, vehicleId, pageable)
                .map(this::toSummary);
    }

    @Transactional(readOnly = true)
    public RequestDetailsDto getById(Long id) {
        return toDetails(findEntity(id));
    }

    @Transactional(readOnly = true)
    public List<RequestSummaryDto> findByCustomer(String customerId) {
        return repository.findByCustomerIdOrderByCreatedAtDesc(customerId).stream()
                .map(this::toSummary)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<RequestSummaryDto> findByVehicle(Long vehicleId) {
        return repository.findByVehicleIdOrderByCreatedAtDesc(vehicleId).stream()
                .map(this::toSummary)
                .toList();
    }

    @Transactional
    public RequestDetailsDto update(Long id, UpdateRequestDto dto) {
        ServiceRequest request = findEntity(id);
        if (request.getStatus() != RequestStatus.CREATED) {
            throw new RequestConflictException("Only requests in CREATED status can be updated");
        }
        if (request.getMaintenanceWindow() != null && dto.scheduledAt() != null
                && !request.getMaintenanceWindow().getStartsAt().equals(dto.scheduledAt())) {
            throw new RequestConflictException("Change the schedule through its maintenance window");
        }

        if (dto.title() != null) request.setTitle(dto.title());
        if (dto.description() != null) request.setDescription(dto.description());
        if (dto.category() != null) request.setCategory(dto.category());
        if (dto.priority() != null) request.setPriority(dto.priority());
        if (dto.city() != null) request.setCity(dto.city());
        if (dto.address() != null) request.setAddress(dto.address());
        if (dto.scheduledAt() != null) request.setScheduledAt(dto.scheduledAt());

        return toDetails(repository.save(request));
    }

    @Transactional
    public RequestDetailsDto changeStatus(Long id, ChangeStatusDto dto) {
        return changeStatus(id, dto, false);
    }

    @Transactional
    public RequestDetailsDto changeStatus(Long id, ChangeStatusDto dto, boolean force) {
        ServiceRequest request = findEntity(id);
        transition(request, dto.newStatus(), dto.changedBy(), dto.comment(), force);
        if (dto.newStatus() == RequestStatus.CANCELLED) {
            detachFromMaintenanceWindow(request);
        }
        return toDetails(repository.save(request));
    }

    @Transactional
    public RequestDetailsDto assign(Long id, Long providerId) {
        ServiceRequest request = findEntity(id);
        request.setProviderId(providerId);
        transition(request, RequestStatus.ASSIGNED, "system", "Provider assigned");
        return toDetails(repository.save(request));
    }

    @Transactional(readOnly = true)
    public List<RequestStatusHistoryDto> getHistory(Long id) {
        ServiceRequest request = findEntity(id);
        return request.getHistory().stream().map(this::toHistory).toList();
    }

    @Transactional
    public RequestDetailsDto cancel(Long id) {
        ServiceRequest request = findEntity(id);
        transition(request, RequestStatus.CANCELLED, "system", "Request cancelled");
        detachFromMaintenanceWindow(request);
        return toDetails(repository.save(request));
    }

    private void detachFromMaintenanceWindow(ServiceRequest request) {
        if (request.getMaintenanceWindow() == null) return;
        if (request.getMaintenanceWindow().getStartsAt().equals(request.getScheduledAt())) {
            request.setScheduledAt(null);
        }
        request.setMaintenanceWindow(null);
    }

    @Transactional(readOnly = true)
    public Map<RequestStatus, Long> getStats() {
        Map<RequestStatus, Long> counts = new EnumMap<>(RequestStatus.class);
        for (RequestStatus status : RequestStatus.values()) {
            counts.put(status, 0L);
        }
        for (Object[] row : repository.countRequestsByStatus()) {
            counts.put((RequestStatus) row[0], (Long) row[1]);
        }
        return counts;
    }

    private ServiceRequest findEntity(Long id) {
        return repository.findWithHistoryById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Request " + id + " was not found"));
    }

    private void transition(ServiceRequest request, RequestStatus target, String changedBy, String comment) {
        transition(request, target, changedBy, comment, false);
    }

    private void transition(ServiceRequest request, RequestStatus target, String changedBy, String comment, boolean force) {
        RequestStatus current = request.getStatus();
        if (!force && !current.canTransitionTo(target)) {
            throw new InvalidStatusTransitionException(
                    "Cannot transition request from " + current + " to " + target);
        }
        request.setStatus(target);
        request.addHistory(newHistory(current, target, changedBy, comment));
    }

    private RequestStatusHistory newHistory(
            RequestStatus oldStatus, RequestStatus newStatus, String changedBy, String comment) {
        RequestStatusHistory entry = new RequestStatusHistory();
        entry.setOldStatus(oldStatus);
        entry.setNewStatus(newStatus);
        entry.setChangedBy(changedBy);
        entry.setChangedAt(LocalDateTime.now());
        entry.setComment(comment);
        return entry;
    }

    private RequestDetailsDto toDetails(ServiceRequest request) {
        return new RequestDetailsDto(
                toSummary(request),
                request.getHistory().stream().map(this::toHistory).toList());
    }

    private RequestSummaryDto toSummary(ServiceRequest request) {
        return new RequestSummaryDto(
                request.getId(),
                request.getCustomerId(),
                request.getVehicleId(),
                request.getProviderId(),
                request.getPartId(),
                request.getTitle(),
                request.getDescription(),
                request.getCategory(),
                request.getStatus(),
                request.getPriority(),
                request.getCity(),
                request.getAddress(),
                request.getScheduledAt(),
                request.getMaintenanceWindow() == null ? null : request.getMaintenanceWindow().getId(),
                request.getCreatedAt(),
                request.getUpdatedAt());
    }

    private RequestStatusHistoryDto toHistory(RequestStatusHistory entry) {
        return new RequestStatusHistoryDto(
                entry.getId(),
                entry.getOldStatus(),
                entry.getNewStatus(),
                entry.getChangedBy(),
                entry.getChangedAt(),
                entry.getComment());
    }
}
