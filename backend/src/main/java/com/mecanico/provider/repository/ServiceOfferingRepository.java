package com.mecanico.provider.repository;

import com.mecanico.provider.entity.ServiceOffering;
import com.mecanico.provider.enums.ServiceType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ServiceOfferingRepository extends JpaRepository<ServiceOffering, Long> {

    @Query("SELECT s FROM ServiceOffering s WHERE s.provider.id = :providerId")
    List<ServiceOffering> findByProviderId(@Param("providerId") Long providerId);

    @Query("SELECT s FROM ServiceOffering s WHERE s.provider.id = :providerId AND s.active = true")
    List<ServiceOffering> findByProviderIdAndActiveTrue(@Param("providerId") Long providerId);

    List<ServiceOffering> findByServiceType(ServiceType serviceType);
}
