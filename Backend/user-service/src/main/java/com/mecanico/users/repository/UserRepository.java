package com.mecanico.users.repository;

import com.mecanico.users.entity.User;
import com.mecanico.users.entity.UserRole;
import com.mecanico.users.entity.UserStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long>, JpaSpecificationExecutor<User> {

    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByPhone(String phone);

    boolean existsByPhoneAndIdNot(String phone, Long id);

    long countByRole(UserRole role);

    long countByStatus(UserStatus status);

    @Query("select u.role, count(u) from User u group by u.role")
    List<Object[]> countGroupedByRole();

    @Query("select u.status, count(u) from User u group by u.status")
    List<Object[]> countGroupedByStatus();
}
