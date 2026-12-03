package com.mecanico.marketplace.repository;

import com.mecanico.marketplace.entity.AlertChannel;
import com.mecanico.marketplace.entity.Notification;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

    Page<Notification> findByUserIdAndChannel(String userId, AlertChannel channel, Pageable pageable);

    Page<Notification> findByUserIdAndChannelAndReadFalse(String userId, AlertChannel channel, Pageable pageable);

    long countByUserIdAndChannelAndReadFalse(String userId, AlertChannel channel);

    Optional<Notification> findByIdAndUserId(Long id, String userId);

    @Modifying
    @Query("update Notification n set n.read = true where n.userId = :userId and n.read = false")
    int markAllRead(@Param("userId") String userId);
}
