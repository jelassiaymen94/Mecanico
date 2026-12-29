package com.autoplatform.requestservice.service;

import com.autoplatform.requestservice.dto.CreateMaintenanceWindowDto;
import com.autoplatform.requestservice.dto.ChangeStatusDto;
import com.autoplatform.requestservice.dto.AssignMaintenanceWindowProvidersDto;
import com.autoplatform.requestservice.dto.MaintenanceWindowDto;
import com.autoplatform.requestservice.dto.MaintenanceWindowSuggestionDto;
import com.autoplatform.requestservice.entity.MaintenanceWindow;
import com.autoplatform.requestservice.entity.MaintenanceWindowStatus;
import com.autoplatform.requestservice.entity.RequestStatus;
import com.autoplatform.requestservice.entity.ServiceRequest;
import com.autoplatform.requestservice.exception.RequestConflictException;
import com.autoplatform.requestservice.exception.ResourceNotFoundException;
import com.autoplatform.requestservice.repository.MaintenanceWindowRepository;
import com.autoplatform.requestservice.repository.ServiceRequestRepository;
import java.time.LocalDateTime;
import java.text.Normalizer;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MaintenanceWindowService {

    private final MaintenanceWindowRepository windowRepository;
    private final ServiceRequestRepository requestRepository;
    private final ServiceRequestService serviceRequestService;

    public MaintenanceWindowService(
            MaintenanceWindowRepository windowRepository,
            ServiceRequestRepository requestRepository,
            ServiceRequestService serviceRequestService) {
        this.windowRepository = windowRepository;
        this.requestRepository = requestRepository;
        this.serviceRequestService = serviceRequestService;
    }

    @Transactional(readOnly = true)
    public List<MaintenanceWindowDto> list(String customerId, MaintenanceWindowStatus status) {
        return windowRepository.findAllByOrderByStartsAtAsc().stream()
                .filter(window -> customerId == null || customerId.isBlank()
                        || window.getCustomerId().equalsIgnoreCase(customerId.trim()))
                .filter(window -> status == null || window.getStatus() == status)
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public MaintenanceWindowDto get(Long id) {
        return toDto(findWindow(id));
    }

    @Transactional
    public MaintenanceWindowDto create(CreateMaintenanceWindowDto dto) {
        if (!dto.endsAt().isAfter(dto.startsAt())) {
            throw new RequestConflictException("Maintenance window end must be after its start");
        }
        if (!dto.startsAt().isAfter(LocalDateTime.now())) {
            throw new RequestConflictException("Maintenance window must start in the future");
        }
        if (new HashSet<>(dto.requestIds()).size() != dto.requestIds().size()) {
            throw new RequestConflictException("A request can only be added once to a maintenance window");
        }

        List<ServiceRequest> requests = dto.requestIds().stream()
                .map(this::findRequest)
                .toList();
        long distinctVehicleCount = requests.stream().map(ServiceRequest::getVehicleId).distinct().count();
        if (distinctVehicleCount > dto.maxVehicles()) {
            throw new RequestConflictException("Selected requests exceed this window's vehicle capacity");
        }
        for (ServiceRequest request : requests) {
            if (!request.getCustomerId().equalsIgnoreCase(dto.customerId().trim())) {
                throw new RequestConflictException("All requests in a window must belong to the same customer");
            }
            if (request.getStatus() != RequestStatus.CREATED) {
                throw new RequestConflictException("Only CREATED requests can be planned in a maintenance window");
            }
            if (request.getMaintenanceWindow() != null) {
                throw new RequestConflictException("Request " + request.getId() + " already belongs to a window");
            }
            if (!sameServiceArea(request.getCity(), dto.location())) {
                throw new RequestConflictException(
                        "Request " + request.getId() + " is outside the maintenance window location");
            }
            if (request.getScheduledAt() != null
                    && (request.getScheduledAt().isBefore(dto.startsAt())
                    || request.getScheduledAt().isAfter(dto.endsAt()))) {
                throw new RequestConflictException(
                        "Request " + request.getId() + " has a scheduled time outside this window");
            }
        }

        MaintenanceWindow window = new MaintenanceWindow();
        window.setCustomerId(dto.customerId().trim());
        window.setTitle(dto.title().trim());
        window.setLocation(dto.location().trim());
        window.setMaxVehicles(dto.maxVehicles());
        window.setNotes(dto.notes() == null || dto.notes().isBlank() ? null : dto.notes().trim());
        window.setStartsAt(dto.startsAt());
        window.setEndsAt(dto.endsAt());
        window.setStatus(MaintenanceWindowStatus.PLANNED);
        windowRepository.save(window);

        for (ServiceRequest request : requests) {
            request.setMaintenanceWindow(window);
            if (request.getScheduledAt() == null) {
                request.setScheduledAt(window.getStartsAt());
            }
        }
        requestRepository.saveAll(requests);
        return toDto(window);
    }

    @Transactional(readOnly = true)
    public List<MaintenanceWindowSuggestionDto> suggestForRequest(Long requestId) {
        ServiceRequest request = findRequest(requestId);
        if (request.getStatus() != RequestStatus.CREATED || request.getMaintenanceWindow() != null) {
            return List.of();
        }
        LocalDateTime now = LocalDateTime.now();
        return windowRepository.findAllByOrderByStartsAtAsc().stream()
                .filter(window -> window.getStatus() == MaintenanceWindowStatus.PLANNED)
                .filter(window -> window.getStartsAt().isAfter(now))
                .filter(window -> window.getCustomerId().equalsIgnoreCase(request.getCustomerId()))
                .filter(window -> sameServiceArea(request.getCity(), window.getLocation()))
                .filter(window -> request.getScheduledAt() == null
                        || (!request.getScheduledAt().isBefore(window.getStartsAt())
                        && !request.getScheduledAt().isAfter(window.getEndsAt())))
                .map(window -> {
                    List<ServiceRequest> attached = requestsFor(window.getId());
                    long vehicleCount = attached.stream().map(ServiceRequest::getVehicleId).distinct().count();
                    boolean vehicleAlreadyIncluded = attached.stream()
                            .anyMatch(item -> item.getVehicleId().equals(request.getVehicleId()));
                    int slotsAfterAdd = window.getMaxVehicles() - (int) vehicleCount
                            - (vehicleAlreadyIncluded ? 0 : 1);
                    return new MaintenanceWindowSuggestionDto(
                            toDto(window),
                            slotsAfterAdd,
                            "Same fleet and service area; " + slotsAfterAdd
                                    + " vehicle slot(s) remain after adding this request.");
                })
                .filter(suggestion -> suggestion.remainingVehicleSlots() >= 0)
                .sorted((a, b) -> {
                    int capacityOrder = Integer.compare(b.remainingVehicleSlots(), a.remainingVehicleSlots());
                    return capacityOrder != 0
                            ? capacityOrder
                            : a.window().startsAt().compareTo(b.window().startsAt());
                })
                .toList();
    }

    @Transactional
    public MaintenanceWindowDto addRequest(Long windowId, Long requestId) {
        MaintenanceWindow window = findWindow(windowId);
        if (window.getStatus() != MaintenanceWindowStatus.PLANNED) {
            throw new RequestConflictException("Requests can only be added to a PLANNED maintenance window");
        }
        ServiceRequest request = findRequest(requestId);
        validateRequestFits(request, window);
        request.setMaintenanceWindow(window);
        if (request.getScheduledAt() == null) {
            request.setScheduledAt(window.getStartsAt());
        }
        requestRepository.save(request);
        return toDto(window);
    }

    @Transactional
    public MaintenanceWindowDto changeStatus(Long id, MaintenanceWindowStatus target) {
        MaintenanceWindow window = findWindow(id);
        MaintenanceWindowStatus current = window.getStatus();
        boolean allowed = switch (current) {
            case PLANNED -> target == MaintenanceWindowStatus.CONFIRMED
                    || target == MaintenanceWindowStatus.CANCELLED;
            case CONFIRMED -> target == MaintenanceWindowStatus.IN_PROGRESS
                    || target == MaintenanceWindowStatus.CANCELLED;
            case IN_PROGRESS -> target == MaintenanceWindowStatus.COMPLETED;
            case COMPLETED, CANCELLED -> false;
        };
        if (!allowed) {
            throw new RequestConflictException("Cannot change maintenance window from " + current + " to " + target);
        }
        List<ServiceRequest> requests = requestsFor(id);
        if (target == MaintenanceWindowStatus.CONFIRMED) {
            if (requests.isEmpty() || requests.stream()
                    .anyMatch(request -> request.getStatus() == RequestStatus.CREATED || request.getProviderId() == null)) {
                throw new RequestConflictException("Assign a provider to every request before confirming this window");
            }
        }
        if (target == MaintenanceWindowStatus.IN_PROGRESS
                && requests.stream().anyMatch(request -> request.getStatus() != RequestStatus.ASSIGNED
                && request.getStatus() != RequestStatus.IN_PROGRESS)) {
            throw new RequestConflictException("Every request must be assigned before this window can start");
        }
        if (target == MaintenanceWindowStatus.COMPLETED
                && requests.stream().anyMatch(request -> request.getStatus() != RequestStatus.IN_PROGRESS
                && request.getStatus() != RequestStatus.COMPLETED)) {
            throw new RequestConflictException("Every request must be in progress before this window can complete");
        }

        if (target == MaintenanceWindowStatus.IN_PROGRESS) {
            for (ServiceRequest request : requests) {
                if (request.getStatus() == RequestStatus.ASSIGNED) {
                    serviceRequestService.changeStatus(request.getId(), new ChangeStatusDto(
                            RequestStatus.IN_PROGRESS,
                            "maintenance-window",
                            "Started with maintenance window #" + id));
                }
            }
        }
        if (target == MaintenanceWindowStatus.COMPLETED) {
            for (ServiceRequest request : requests) {
                if (request.getStatus() == RequestStatus.IN_PROGRESS) {
                    serviceRequestService.changeStatus(request.getId(), new ChangeStatusDto(
                            RequestStatus.COMPLETED,
                            "maintenance-window",
                            "Completed with maintenance window #" + id));
                }
            }
        }

        if (target == MaintenanceWindowStatus.CANCELLED) {
            for (ServiceRequest request : requests) {
                request.setMaintenanceWindow(null);
                if (window.getStartsAt().equals(request.getScheduledAt())) {
                    request.setScheduledAt(null);
                }
            }
        }
        window.setStatus(target);
        return toDto(windowRepository.save(window));
    }

    @Transactional
    public MaintenanceWindowDto assignProviders(Long id, AssignMaintenanceWindowProvidersDto dto) {
        MaintenanceWindow window = findWindow(id);
        if (window.getStatus() != MaintenanceWindowStatus.PLANNED) {
            throw new RequestConflictException("Providers can only be assigned while a window is PLANNED");
        }
        List<ServiceRequest> requests = requestsFor(id);
        if (requests.isEmpty()) {
            throw new RequestConflictException("This maintenance window has no requests");
        }

        var assignments = dto.assignments().stream().collect(java.util.stream.Collectors.toMap(
                assignment -> assignment.requestId(),
                assignment -> assignment.providerId(),
                (first, duplicate) -> {
                    throw new RequestConflictException("A request can only have one provider assignment");
                }));
        var requestIds = requests.stream().map(ServiceRequest::getId).collect(java.util.stream.Collectors.toSet());
        if (!assignments.keySet().equals(requestIds)) {
            throw new RequestConflictException("Assign exactly one provider to every request in this window");
        }
        if (assignments.values().stream().distinct().count() > 2) {
            throw new RequestConflictException("A maintenance window can have at most two providers");
        }
        for (ServiceRequest request : requests) {
            Long providerId = assignments.get(request.getId());
            if (request.getStatus() == RequestStatus.ASSIGNED && providerId.equals(request.getProviderId())) {
                continue;
            }
            if (request.getStatus() != RequestStatus.CREATED) {
                throw new RequestConflictException(
                        "Request " + request.getId() + " must be CREATED or already assigned to the selected provider");
            }
        }

        for (ServiceRequest request : requests) {
            if (request.getStatus() == RequestStatus.CREATED) {
                serviceRequestService.assign(request.getId(), assignments.get(request.getId()));
            }
        }
        window.setStatus(MaintenanceWindowStatus.CONFIRMED);
        return toDto(windowRepository.save(window));
    }

    @Transactional
    public void delete(Long id) {
        MaintenanceWindow window = findWindow(id);
        for (ServiceRequest request : requestRepository.findByMaintenanceWindowIdOrderByCreatedAtAsc(id)) {
            request.setMaintenanceWindow(null);
            if ((window.getStatus() == MaintenanceWindowStatus.PLANNED
                    || window.getStatus() == MaintenanceWindowStatus.CONFIRMED)
                    && window.getStartsAt().equals(request.getScheduledAt())) {
                request.setScheduledAt(null);
            }
        }
        windowRepository.delete(window);
    }

    private MaintenanceWindow findWindow(Long id) {
        return windowRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Maintenance window " + id + " was not found"));
    }

    private ServiceRequest findRequest(Long id) {
        return requestRepository.findWithHistoryById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Request " + id + " was not found"));
    }

    private MaintenanceWindowDto toDto(MaintenanceWindow window) {
        List<Long> requestIds = requestsFor(window.getId())
                .stream()
                .map(ServiceRequest::getId)
                .toList();
        return new MaintenanceWindowDto(
                window.getId(),
                window.getCustomerId(),
                window.getTitle(),
                window.getLocation(),
                window.getMaxVehicles(),
                window.getNotes(),
                window.getStartsAt(),
                window.getEndsAt(),
                window.getStatus(),
                requestIds,
                window.getCreatedAt(),
                window.getUpdatedAt());
    }

    private List<ServiceRequest> requestsFor(Long windowId) {
        return requestRepository.findByMaintenanceWindowIdOrderByCreatedAtAsc(windowId);
    }

    private void validateRequestFits(ServiceRequest request, MaintenanceWindow window) {
        if (request.getStatus() != RequestStatus.CREATED) {
            throw new RequestConflictException("Only CREATED requests can be added to a maintenance window");
        }
        if (request.getMaintenanceWindow() != null) {
            throw new RequestConflictException("Request " + request.getId() + " already belongs to a window");
        }
        if (!request.getCustomerId().equalsIgnoreCase(window.getCustomerId())) {
            throw new RequestConflictException("Request and maintenance window must belong to the same customer");
        }
        if (!sameServiceArea(request.getCity(), window.getLocation())) {
            throw new RequestConflictException("Request is outside the maintenance window service area");
        }
        if (request.getScheduledAt() != null
                && (request.getScheduledAt().isBefore(window.getStartsAt())
                || request.getScheduledAt().isAfter(window.getEndsAt()))) {
            throw new RequestConflictException("Request has a scheduled time outside this window");
        }
        List<ServiceRequest> attached = requestsFor(window.getId());
        boolean vehicleAlreadyIncluded = attached.stream()
                .anyMatch(item -> item.getVehicleId().equals(request.getVehicleId()));
        long vehicleCount = attached.stream().map(ServiceRequest::getVehicleId).distinct().count();
        if (!vehicleAlreadyIncluded && vehicleCount >= window.getMaxVehicles()) {
            throw new RequestConflictException("Maintenance window has no vehicle capacity remaining");
        }
    }

    private boolean sameServiceArea(String requestCity, String windowLocation) {
        if (requestCity == null || requestCity.isBlank()) {
            return true;
        }
        String city = normalize(requestCity);
        String location = normalize(windowLocation);
        return city.equals(location) || city.contains(location) || location.contains(city);
    }

    private String normalize(String value) {
        return Normalizer.normalize(value.trim().toLowerCase(Locale.ROOT), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "");
    }
}
