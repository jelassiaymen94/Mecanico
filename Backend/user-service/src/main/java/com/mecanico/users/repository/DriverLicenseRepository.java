package com.mecanico.users.repository;

import com.mecanico.users.entity.DriverLicense;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.time.LocalDate;
import java.util.List;

public interface DriverLicenseRepository extends JpaRepository<DriverLicense, Long> {
    Optional<DriverLicense> findByUserId(Long userId);
    List<DriverLicense> findAllByExpiryDateBetween(LocalDate from, LocalDate to);
}
