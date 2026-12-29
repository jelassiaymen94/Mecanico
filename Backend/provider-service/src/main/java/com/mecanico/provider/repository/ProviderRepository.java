package com.mecanico.provider.repository;

import com.mecanico.provider.entity.Provider;
import com.mecanico.provider.enums.ProviderStatus;
import com.mecanico.provider.enums.ProviderType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ProviderRepository extends JpaRepository<Provider, Long>, JpaSpecificationExecutor<Provider> {

    List<Provider> findByType(ProviderType type);

    List<Provider> findByCityIgnoreCase(String city);

    List<Provider> findByStatus(ProviderStatus status);

    List<Provider> findByAvailableTrue();

    java.util.Optional<Provider> findByUserId(String userId);

    // Search query by keywords (name, city, address, description)
    @Query("SELECT p FROM Provider p WHERE " +
           "(:type IS NULL OR p.type = :type) AND " +
           "(:city IS NULL OR LOWER(p.city) LIKE LOWER(CONCAT('%', :city, '%'))) AND " +
           "(:status IS NULL OR p.status = :status) AND " +
           "(:available IS NULL OR p.available = :available) AND " +
           "(:query IS NULL OR (" +
           "   LOWER(p.name) LIKE LOWER(CONCAT('%', :query, '%')) OR " +
           "   LOWER(p.address) LIKE LOWER(CONCAT('%', :query, '%')) OR " +
           "   LOWER(p.description) LIKE LOWER(CONCAT('%', :query, '%'))" +
           "))")
    List<Provider> searchProviders(@Param("type") ProviderType type,
                                   @Param("city") String city,
                                   @Param("status") ProviderStatus status,
                                   @Param("available") Boolean available,
                                   @Param("query") String query);

    // Haversine formula to find providers within radiusKm (in km)
    @Query(value = "SELECT *, " +
           "(6371 * acos(least(1, greatest(-1, cos(radians(:latitude)) * cos(radians(latitude)) * " +
           "cos(radians(longitude) - radians(:longitude)) + " +
           "sin(radians(:latitude)) * sin(radians(latitude)))))) AS distance " +
           "FROM providers " +
           "WHERE status = 'ACTIVE' AND available = 1 AND latitude IS NOT NULL AND longitude IS NOT NULL " +
           "HAVING distance <= :radiusKm " +
           "ORDER BY distance ASC",
           nativeQuery = true)
    List<Provider> findNearbyProviders(@Param("latitude") Double latitude,
                                       @Param("longitude") Double longitude,
                                       @Param("radiusKm") Double radiusKm);
}
