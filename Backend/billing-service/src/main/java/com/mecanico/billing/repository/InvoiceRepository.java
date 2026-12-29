package com.mecanico.billing.repository;

import com.mecanico.billing.entity.Invoice;
import com.mecanico.billing.entity.InvoiceStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface InvoiceRepository extends JpaRepository<Invoice, Long>, JpaSpecificationExecutor<Invoice> {
    Optional<Invoice> findByRequestId(Long requestId);
    List<Invoice> findByDriverIdOrderByCreatedAtDesc(Long driverId);
    List<Invoice> findByProviderIdOrderByCreatedAtDesc(Long providerId);
    List<Invoice> findByProviderIdAndStatus(Long providerId, InvoiceStatus status);
    List<Invoice> findByProviderIdAndStatusInOrderByCreatedAtDesc(Long providerId, List<InvoiceStatus> statuses);
    List<Invoice> findAllByOrderByCreatedAtDesc();

    @Query("SELECT i FROM Invoice i WHERE i.driverId = :driverId AND (:status IS NULL OR i.status = :status) ORDER BY i.createdAt DESC")
    List<Invoice> findByDriverIdAndOptionalStatus(@Param("driverId") Long driverId, @Param("status") InvoiceStatus status);
}
