package com.mecanico.marketplace.repository;

import com.mecanico.marketplace.entity.Order;
import com.mecanico.marketplace.entity.OrderStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;

public interface OrderRepository extends JpaRepository<Order, Long>, JpaSpecificationExecutor<Order> {

    @Query("""
            select coalesce(sum(o.totalPrice), 0) from Order o
            where o.buyerId = :buyerId
              and (:status is null or o.status = :status)
              and (:from is null or o.createdAt >= :from)
              and (:to is null or o.createdAt <= :to)
            """)
    BigDecimal sumTotalPriceForHistory(
            @Param("buyerId") String buyerId,
            @Param("status") OrderStatus status,
            @Param("from") Instant from,
            @Param("to") Instant to
    );
}
