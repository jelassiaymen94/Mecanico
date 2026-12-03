package com.mecanico.gateway.config;

import org.springframework.cloud.loadbalancer.annotation.LoadBalancerClient;
import org.springframework.context.annotation.Configuration;

/**
 * Applies a dedicated load-balancing strategy to the marketplace service only.
 * The referenced configuration stays outside the main application context and
 * is instantiated by Spring Cloud LoadBalancer for this service.
 */
@Configuration(proxyBeanMethods = false)
@LoadBalancerClient(name = "marketplace-service", configuration = RandomLoadBalancerConfig.class)
public class LoadBalancerClientConfig {
}
