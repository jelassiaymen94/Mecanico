package com.mecanico.provider.repository;

import com.mecanico.provider.entity.AvailabilitySlot;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AvailabilitySlotRepository extends JpaRepository<AvailabilitySlot, Long> {

    @Query("SELECT a FROM AvailabilitySlot a WHERE a.provider.id = :providerId")
    List<AvailabilitySlot> findByProviderId(@Param("providerId") Long providerId);

    @Query("SELECT a FROM AvailabilitySlot a WHERE a.provider.id = :providerId ORDER BY a.dayOfWeek ASC")
    List<AvailabilitySlot> findByProviderIdOrderByDayOfWeekAsc(@Param("providerId") Long providerId);

    @Query("SELECT a FROM AvailabilitySlot a WHERE a.provider.id = :providerId AND a.dayOfWeek = :dayOfWeek")
    Optional<AvailabilitySlot> findByProviderIdAndDayOfWeek(@Param("providerId") Long providerId, @Param("dayOfWeek") Integer dayOfWeek);

    @Modifying
    @Query("DELETE FROM AvailabilitySlot a WHERE a.provider.id = :providerId")
    void deleteByProviderId(@Param("providerId") Long providerId);
}
