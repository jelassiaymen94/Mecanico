package com.mecanico.users.repository;
import com.mecanico.users.entity.VerificationToken; import org.springframework.data.jpa.repository.JpaRepository; import java.util.Optional;
public interface VerificationTokenRepository extends JpaRepository<VerificationToken,Long>{Optional<VerificationToken> findFirstByUserIdAndTypeAndUsedFalseOrderByExpiresAtDesc(Long userId,String type);}
