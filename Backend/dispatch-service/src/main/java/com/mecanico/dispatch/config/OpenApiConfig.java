package com.mecanico.dispatch.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.servers.Server;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI dispatchOpenApi() {
        return new OpenAPI()
                .servers(List.of(new Server().url("/").description("Current host")))
                .info(new Info()
                        .title("Mecanico Dispatch API")
                        .description("Service requests, provider assignment and live tracking")
                        .version("v1"));
    }
}
