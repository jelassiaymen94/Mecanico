package com.mecanico.marketplace.repository;

import com.mecanico.marketplace.entity.PriceWatch;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PriceWatchRepository extends JpaRepository<PriceWatch, Long> {

    List<PriceWatch> findByListingId(Long listingId);

    List<PriceWatch> findByUserIdOrderByCreatedAtDesc(String userId);

    Optional<PriceWatch> findByIdAndUserId(Long id, String userId);

    boolean existsByUserIdAndListingId(String userId, Long listingId);

    void deleteByListingId(Long listingId);
}
