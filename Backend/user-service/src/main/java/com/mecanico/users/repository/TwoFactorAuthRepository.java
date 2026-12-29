package com.mecanico.users.repository;
import com.mecanico.users.entity.TwoFactorAuth;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface TwoFactorAuthRepository extends JpaRepository<TwoFactorAuth,Long>{Optional<TwoFactorAuth> findByUserId(Long userId);}
