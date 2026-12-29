package com.mecanico.provider.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import java.io.IOException;

@Configuration
class ProviderSecurityConfig {
    @Bean
    SecurityFilterChain providerSecurity(HttpSecurity http, ObjectMapper json,
                                         @Value("${mecanico.security.jwt.secret}") String secret) throws Exception {
        return http.csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((request, response, error) -> {
                            response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer");
                            problem(json, response, HttpStatus.UNAUTHORIZED, "Connectez-vous pour effectuer cette action.");
                        })
                        .accessDeniedHandler((request, response, error) ->
                                problem(json, response, HttpStatus.FORBIDDEN, "Votre compte ne peut pas effectuer cette action.")))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/providers", "/api/providers/**", "/v3/api-docs/**",
                                "/swagger-ui/**", "/swagger-ui.html", "/actuator/health", "/actuator/health/**",
                                "/actuator/info", "/actuator/prometheus").permitAll()
                        .requestMatchers(HttpMethod.DELETE, "/api/providers/{id}").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PATCH, "/api/providers/{id}/status", "/api/providers/{id}/deactivate").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/providers/{id}/rating").hasRole("ADMIN")
                        .requestMatchers("/api/providers", "/api/providers/**", "/api/services/**", "/api/availability/**")
                                .hasAnyRole("ADMIN", "PROVIDER")
                        .anyRequest().denyAll())
                .addFilterBefore(new ProviderTokenFilter(secret), UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    private void problem(ObjectMapper json, HttpServletResponse response, HttpStatus status, String detail) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        json.writeValue(response.getOutputStream(), ProblemDetail.forStatusAndDetail(status, detail));
    }
}
