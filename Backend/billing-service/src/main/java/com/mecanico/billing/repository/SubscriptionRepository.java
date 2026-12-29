package com.mecanico.billing.repository;

import com.mecanico.billing.entity.Subscription;
import com.mecanico.billing.entity.SubscriptionStatus;
import com.mecanico.billing.entity.UserType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SubscriptionRepository extends JpaRepository<Subscription, Long> {
    Optional<Subscription> findFirstByUserIdAndUserTypeAndStatus(Long userId, UserType userType, SubscriptionStatus status);
    List<Subscription> findByUserIdOrderByStartDateDesc(Long userId);
    List<Subscription> findByStatus(SubscriptionStatus status);
}
