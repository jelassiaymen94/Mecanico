package com.mecanico.gateway;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.client.discovery.EnableDiscoveryClient;
import org.springframework.cloud.gateway.route.RouteLocator;
import org.springframework.cloud.gateway.route.builder.GatewayFilterSpec;
import org.springframework.cloud.gateway.route.builder.RouteLocatorBuilder;
import org.springframework.context.annotation.Bean;

@EnableDiscoveryClient
@SpringBootApplication
public class ApiGatewayApplication {

    public static void main(String[] args) {
        SpringApplication.run(ApiGatewayApplication.class, args);
    }

    private GatewayFilterSpec dedupeCors(GatewayFilterSpec f) {
        return f.dedupeResponseHeader("Access-Control-Allow-Credentials Access-Control-Allow-Origin", "RETAIN_FIRST");
    }

    @Bean
    public RouteLocator gatewayRoutes(RouteLocatorBuilder builder) {
        return builder.routes()
                // Review & Rating service (MS5): reviews, ratings, replies, moderation
                .route("mecanico-review-service", r -> r
                        .path("/api/reviews/**", "/api/internal/requests/**")
                        .filters(this::dedupeCors)
                        .uri("lb://mecanico-review-service"))

                // Users service: auth, profiles, addresses, admin user management, internal lookup
                .route("mecanico-user-service", r -> r
                        .path("/api/auth/**", "/api/users/**", "/api/admin/users", "/api/admin/users/**", "/api/internal/**")
                        .filters(this::dedupeCors)
                        .uri("lb://mecanico-user-service"))

                // Vehicle Passport service: vehicles, catalog, dashboard, notifications, admin scan
                .route("mecanico-vehicle-passport-service", r -> r
                        .path("/api/admin/scan", "/api/catalog/**", "/api/vehicles/**", "/api/dashboard/**", "/api/notifications/**", "/api/me/**")
                        .filters(this::dedupeCors)
                        .uri("lb://mecanico-vehicle-passport-service"))

                // Marketplace service: listings and orders
                .route("marketplace-service", r -> r
                        .path("/api/v1/listings/**", "/api/v1/orders/**")
                        .filters(this::dedupeCors)
                        .uri("lb://marketplace-service"))

                // Dispatch & Live Tracking service: providers and service requests
                .route("dispatch-service", r -> r
                        .path("/api/v1/providers/**", "/api/v1/service-requests/**")
                        .filters(this::dedupeCors)
                        .uri("lb://dispatch-service"))

                // Billing & Payment service: quotes, invoices, PDF receipts, subscriptions, revenue
                .route("billing-service", r -> r
                        .path("/billing/**")
                        .filters(this::dedupeCors)
                        .uri("lb://billing-service"))

                .route("billing-service-api", r -> r
                        .path("/api/billing/**")
                        .filters(f -> dedupeCors(f).stripPrefix(1))
                        .uri("lb://billing-service"))

                // Provider service: garages, towing, EV charging, service offerings, availability slots
                .route("provider-service", r -> r
                        .path("/api/providers/**", "/api/services/**", "/api/availability/**")
                        .filters(this::dedupeCors)
                        .uri("lb://provider-service"))

                // Request service (MS2): vehicle service requests & status history
                .route("request-service", r -> r
                        .path("/api/requests/**")
                        .filters(this::dedupeCors)
                        .uri("lb://request-service"))

                // Aggregated OpenAPI / Swagger docs routes
                .route("user-service-docs", r -> r
                        .path("/user-service/v3/api-docs")
                        .filters(f -> dedupeCors(f).rewritePath("/user-service/v3/api-docs", "/v3/api-docs"))
                        .uri("lb://mecanico-user-service"))

                .route("vehicle-passport-service-docs", r -> r
                        .path("/vehicle-passport-service/v3/api-docs")
                        .filters(f -> dedupeCors(f).rewritePath("/vehicle-passport-service/v3/api-docs", "/v3/api-docs"))
                        .uri("lb://mecanico-vehicle-passport-service"))

                .route("marketplace-service-docs", r -> r
                        .path("/marketplace-service/v3/api-docs")
                        .filters(f -> dedupeCors(f).rewritePath("/marketplace-service/v3/api-docs", "/v3/api-docs"))
                        .uri("lb://marketplace-service"))

                .route("dispatch-service-docs", r -> r
                        .path("/dispatch-service/v3/api-docs")
                        .filters(f -> dedupeCors(f).rewritePath("/dispatch-service/v3/api-docs", "/v3/api-docs"))
                        .uri("lb://dispatch-service"))

                .route("billing-service-docs", r -> r
                        .path("/billing-service/v3/api-docs")
                        .filters(f -> dedupeCors(f).rewritePath("/billing-service/v3/api-docs", "/v3/api-docs"))
                        .uri("lb://billing-service"))

                .route("provider-service-docs", r -> r
                        .path("/provider-service/v3/api-docs")
                        .filters(f -> dedupeCors(f).rewritePath("/provider-service/v3/api-docs", "/v3/api-docs"))
                        .uri("lb://provider-service"))

                .route("request-service-docs", r -> r
                        .path("/request-service/v3/api-docs")
                        .filters(f -> dedupeCors(f).rewritePath("/request-service/v3/api-docs", "/v3/api-docs"))
                        .uri("lb://request-service"))

                .route("review-service-docs", r -> r
                        .path("/review-service/v3/api-docs")
                        .filters(f -> dedupeCors(f).rewritePath("/review-service/v3/api-docs", "/v3/api-docs"))
                        .uri("lb://mecanico-review-service"))

                .build();
    }
}
