package com.mecanico.provider.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI customOpenAPI() {
        return new OpenAPI()
                .servers(java.util.List.of(new io.swagger.v3.oas.models.servers.Server().url("/")))
                .components(new io.swagger.v3.oas.models.Components().addSecuritySchemes("bearer",
                        new io.swagger.v3.oas.models.security.SecurityScheme()
                                .type(io.swagger.v3.oas.models.security.SecurityScheme.Type.HTTP)
                                .scheme("bearer").bearerFormat("JWT")))
                .info(new Info()
                        .title("Mecanico - Provider Service API (MS4)")
                        .version("1.0.0")
                        .description("Microservice Catalogue des prestataires automobiles: gestion des prestataires (mécanicien, remorquage, carburant, recharge VE, parking), des offres de services avec tarification, et des disponibilités.")
                        .contact(new Contact()
                                .name("Mecanico Team - Provider Service")
                                .email("contact@mecanico.tn"))
                        .license(new License().name("Apache 2.0")));
    }
}
