package com.mecanico.billing.repository;

import com.mecanico.billing.entity.Quote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface QuoteRepository extends JpaRepository<Quote, Long> {
    List<Quote> findByProviderIdOrderByCreatedAtDesc(Long providerId);
    List<Quote> findByRequestId(Long requestId);
    List<Quote> findAllByOrderByCreatedAtDesc();
}
