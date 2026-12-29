package com.mecanico.billing.service;

import com.mecanico.billing.client.UserServiceClient;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Resolves driver email addresses from user-service protected by a Resilience4j CircuitBreaker.
 */
@Service
public class UserContactService {

    private static final Logger log = LoggerFactory.getLogger(UserContactService.class);

    private final UserServiceClient userServiceClient;

    @Value("${billing.mail.fallback-recipient:client@mecanico.tn}")
    private String fallbackRecipient;

    public UserContactService(UserServiceClient userServiceClient) {
        this.userServiceClient = userServiceClient;
    }

    private static final String FALLBACK_DRIVER_NAME = "Client Mecanico";

    @CircuitBreaker(name = "userService", fallbackMethod = "getDriverEmailFallback")
    public String getDriverEmail(Long driverId) {
        if (driverId == null) {
            return fallbackRecipient;
        }
        UserServiceClient.InternalUserDto user = userServiceClient.getUserById(driverId);
        if (user != null && user.email() != null && !user.email().isBlank()) {
            return user.email().trim();
        }
        log.warn("user-service returned empty email for driverId={}, using fallback recipient", driverId);
        return fallbackRecipient;
    }

    public String getDriverEmailFallback(Long driverId, Throwable cause) {
        log.warn("CircuitBreaker fallback for user-service (driverId={}): {}. Using fallback email {}",
                driverId, cause != null ? cause.getMessage() : "unknown", fallbackRecipient);
        return fallbackRecipient;
    }

    @CircuitBreaker(name = "userService", fallbackMethod = "getDriverFullNameFallback")
    public String getDriverFullName(Long driverId) {
        if (driverId == null) {
            return FALLBACK_DRIVER_NAME;
        }
        UserServiceClient.InternalUserDto user = userServiceClient.getUserById(driverId);
        if (user != null && user.fullName() != null && !user.fullName().isBlank()) {
            return user.fullName().trim();
        }
        return FALLBACK_DRIVER_NAME;
    }

    public String getDriverFullNameFallback(Long driverId, Throwable cause) {
        log.warn("CircuitBreaker fallback for user-service fullName (driverId={}): {}. Using fallback '{}'",
                driverId, cause != null ? cause.getMessage() : "unknown", FALLBACK_DRIVER_NAME);
        return FALLBACK_DRIVER_NAME;
    }
}
