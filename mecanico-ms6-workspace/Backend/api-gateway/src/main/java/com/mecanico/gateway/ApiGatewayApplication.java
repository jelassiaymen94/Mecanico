package com.mecanico.gateway;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.client.discovery.EnableDiscoveryClient;

/**
 * MECANICO Spring Cloud API Gateway
 * ESPRIT MT-41 Distributed Architecture Standard - Semaine 5
 * Port: 8080
 * Routes requests to microservices registered in Eureka (e.g., lb://billing-service)
 */
@SpringBootApplication
@EnableDiscoveryClient
public class ApiGatewayApplication {

    public static void main(String[] args) {
        SpringApplication.run(ApiGatewayApplication.class, args);
    }
}
