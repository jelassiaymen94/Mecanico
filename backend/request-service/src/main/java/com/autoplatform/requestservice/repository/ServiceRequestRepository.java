package com.autoplatform.requestservice.repository;

import com.autoplatform.requestservice.entity.RequestCategory;
import com.autoplatform.requestservice.entity.RequestStatus;
import com.autoplatform.requestservice.entity.ServiceRequest;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ServiceRequestRepository extends JpaRepository<ServiceRequest, Long> {

    @Query("""
            select r from ServiceRequest r
            where (:status is null or r.status = :status)
              and (:category is null or r.category = :category)
              and (:customerId is null or r.customerId = :customerId)
              and (:vehicleId is null or r.vehicleId = :vehicleId)
            """)
    Page<ServiceRequest> findFiltered(
            @Param("status") RequestStatus status,
            @Param("category") RequestCategory category,
            @Param("customerId") String customerId,
            @Param("vehicleId") Long vehicleId,
            Pageable pageable);

    List<ServiceRequest> findByCustomerIdOrderByCreatedAtDesc(String customerId);

    List<ServiceRequest> findByVehicleIdOrderByCreatedAtDesc(Long vehicleId);

    Optional<ServiceRequest> findWithHistoryById(Long id);

    List<ServiceRequest> findByMaintenanceWindowIdOrderByCreatedAtAsc(Long maintenanceWindowId);

    @Query("select r.status, count(r) from ServiceRequest r group by r.status")
    List<Object[]> countRequestsByStatus();

}
