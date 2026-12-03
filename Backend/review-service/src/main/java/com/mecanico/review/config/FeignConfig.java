package com.mecanico.review.config;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.cloud.openfeign.EnableFeignClients;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConditionalOnProperty(name = "mecanico.integrations.enabled", havingValue = "true")
@EnableFeignClients(basePackages = "com.mecanico.review.client")
public class FeignConfig {
}
