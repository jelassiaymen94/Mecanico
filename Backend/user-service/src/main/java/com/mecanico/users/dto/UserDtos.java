package com.mecanico.users.dto;

import java.time.LocalDateTime;
import java.util.List;

public final class UserDtos {

    private UserDtos() {
    }

    public record UserResponse(
            Long id,
            String email,
            String firstName,
            String lastName,
            String fullName,
            String phone,
            String role,
            String status,
            String avatarUrl,
            String companyName,
            String bio,
            java.time.LocalDate dateOfBirth,
            boolean emailVerified,
            LocalDateTime lastLoginAt,
            LocalDateTime createdAt,
            String emergencyContactName,
            String emergencyContactPhone,
            String bloodType
    ) {
    }

    public record UpdateProfileRequest(
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 80) String firstName,
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 80) String lastName,
            @jakarta.validation.constraints.Size(max = 30) String phone,
            @jakarta.validation.constraints.Size(max = 2000000) String avatarUrl,
            @jakarta.validation.constraints.Size(max = 150) String companyName,
            @jakarta.validation.constraints.Size(max = 1000) String bio,
            java.time.LocalDate dateOfBirth,
            @jakarta.validation.constraints.Size(max = 120) String emergencyContactName,
            @jakarta.validation.constraints.Size(max = 30) String emergencyContactPhone,
            @jakarta.validation.constraints.Pattern(regexp = "|A[+-]?|B[+-]?|AB[+-]?|O[+-]?", message = "Invalid blood type") String bloodType
    ) {
    }

    public record ChangePasswordRequest(
            @jakarta.validation.constraints.NotBlank String currentPassword,
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(min = 8, max = 100) String newPassword
    ) {
    }

    public record AdminCreateUserRequest(
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Email @jakarta.validation.constraints.Size(max = 180) String email,
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(min = 8, max = 100) String password,
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 80) String firstName,
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 80) String lastName,
            @jakarta.validation.constraints.Size(max = 30) String phone,
            @jakarta.validation.constraints.NotNull com.mecanico.users.entity.UserRole role,
            com.mecanico.users.entity.UserStatus status,
            @jakarta.validation.constraints.Size(max = 150) String companyName
    ) {
    }

    public record AdminUpdateUserRequest(
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 80) String firstName,
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 80) String lastName,
            @jakarta.validation.constraints.Size(max = 30) String phone,
            @jakarta.validation.constraints.Size(max = 500) String avatarUrl,
            @jakarta.validation.constraints.Size(max = 150) String companyName,
            @jakarta.validation.constraints.Size(max = 1000) String bio,
            java.time.LocalDate dateOfBirth,
            @jakarta.validation.constraints.NotNull com.mecanico.users.entity.UserRole role,
            @jakarta.validation.constraints.NotNull com.mecanico.users.entity.UserStatus status
    ) {
    }

    public record RoleUpdateRequest(@jakarta.validation.constraints.NotNull com.mecanico.users.entity.UserRole role) {
    }

    public record StatusUpdateRequest(@jakarta.validation.constraints.NotNull com.mecanico.users.entity.UserStatus status) {
    }

    public record UserStatsResponse(
            long totalUsers,
            long activeUsers,
            long pendingUsers,
            long suspendedUsers,
            java.util.Map<String, Long> usersByRole,
            java.util.Map<String, Long> usersByStatus
    ) {
    }

    public record InternalUserResponse(
            Long id,
            String email,
            String fullName,
            String role,
            String status
    ) {
    }

    public record SessionResponse(Long id, String browser, String operatingSystem, String ipAddress,
                                  String approximateCity, LocalDateTime createdAt, LocalDateTime lastActiveAt,
                                  boolean current) {}

    public record SessionActionRequest(@jakarta.validation.constraints.NotBlank String currentRefreshToken) {}

    public record NotificationPreferenceRequest(java.time.LocalTime quietStart, java.time.LocalTime quietEnd,
                                                com.mecanico.users.entity.NotificationFrequency frequency,
                                                boolean documentsExpiring, boolean maintenanceReminders,
                                                boolean licenseExpiring, boolean securityLogins) {}

    public record NotificationPreferenceResponse(java.time.LocalTime quietStart, java.time.LocalTime quietEnd,
                                                 com.mecanico.users.entity.NotificationFrequency frequency,
                                                 boolean documentsExpiring, boolean maintenanceReminders,
                                                 boolean licenseExpiring, boolean securityLogins) {}

    public record AuditEventResponse(Long id, Long userId, String eventType, String message,
                                     String ipAddress, java.time.LocalDateTime createdAt) {}

    public record ImpersonationResponse(String accessToken, long expiresIn, UserResponse user, String warning) {}

    public record PageResponse<T>(
            List<T> content,
            int page,
            int size,
            long totalElements,
            int totalPages,
            boolean first,
            boolean last
    ) {
        public static <T> PageResponse<T> from(org.springframework.data.domain.Page<T> page) {
            return new PageResponse<>(page.getContent(), page.getNumber(), page.getSize(),
                    page.getTotalElements(), page.getTotalPages(), page.isFirst(), page.isLast());
        }
    }
}
