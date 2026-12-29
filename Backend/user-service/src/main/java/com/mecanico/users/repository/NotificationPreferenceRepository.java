package com.mecanico.users.repository;
import com.mecanico.users.entity.NotificationPreference;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface NotificationPreferenceRepository extends JpaRepository<NotificationPreference, Long> { Optional<NotificationPreference> findByUserId(Long userId); }
