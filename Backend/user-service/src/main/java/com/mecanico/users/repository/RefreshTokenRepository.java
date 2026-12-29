package com.mecanico.users.repository;

import com.mecanico.users.entity.RefreshToken;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.List;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, Long> {

    Optional<RefreshToken> findByTokenAndRevokedFalse(String token);

    void deleteByUserId(Long userId);

    void deleteByExpiresAtBefore(LocalDateTime dateTime);

    List<RefreshToken> findAllByUserIdAndRevokedFalseAndExpiresAtAfterOrderByCreatedAtDesc(Long userId, LocalDateTime now);
    Optional<RefreshToken> findByIdAndUserId(Long id, Long userId);
}
