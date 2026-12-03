package com.mecanico.dispatch.repository;

import com.mecanico.dispatch.entity.Provider;
import com.mecanico.dispatch.entity.ProviderStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.List;

public interface ProviderRepository extends JpaRepository<Provider, Long>, JpaSpecificationExecutor<Provider> {

    List<Provider> findByStatus(ProviderStatus status);
}
