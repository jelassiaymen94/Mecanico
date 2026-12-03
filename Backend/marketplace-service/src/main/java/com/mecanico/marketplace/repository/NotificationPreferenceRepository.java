package com.mecanico.marketplace.repository;

import com.mecanico.marketplace.entity.NotificationPreference;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface NotificationPreferenceRepository extends JpaRepository<NotificationPreference, Long> {

    Optional<NotificationPreference> findByUserId(String userId);

    List<NotificationPreference> findByUserIdIn(Collection<String> userIds);
}
