package com.mecanico.billing;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.client.discovery.EnableDiscoveryClient;

/**
 * MECANICO MS6 — Billing & Payment Service
 * Semaine 5: Eureka Discovery + Spring Cloud Gateway + MS6 Billing
 * Port: 8086
 */
@SpringBootApplication
@EnableDiscoveryClient
public class BillingServiceApplication {

    public static void main(String[] args) {
        SpringApplication.run(BillingServiceApplication.class, args);
    }
}
