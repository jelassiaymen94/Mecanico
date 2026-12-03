package com.mecanico.billing.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import io.swagger.v3.oas.models.servers.Server;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI customOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("MECANICO — MS6 Billing & Payment Service API")
                        .version("1.0.0")
                        .description("Microservice de Facturation, Devis, Abonnements et Répartition des Commissions (Semaine 5 — ESPRIT MT-41)")
                        .contact(new Contact()
                                .name("Équipe MECANICO / ESPRIT MT-41")
                                .email("contact@mecanico.tn")
                                .url("https://mecanico.tn"))
                        .license(new License().name("Apache 2.0").url("https://springdoc.org")))
                .servers(List.of(
                        new Server().url("http://localhost:8086").description("Direct Billing Service URL"),
                        new Server().url("http://localhost:8080").description("Spring Cloud API Gateway URL")
                ));
    }
}
