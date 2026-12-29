package com.mecanico.users.dto;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record LoginRequest(
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Email String email,
            @jakarta.validation.constraints.NotBlank String password,
            String totpCode
    ) {
    }

    public record RegisterRequest(
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Email @jakarta.validation.constraints.Size(max = 180) String email,
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(min = 8, max = 100) String password,
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 80) String firstName,
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 80) String lastName,
            @jakarta.validation.constraints.Size(max = 30) String phone,
            @jakarta.validation.constraints.Size(max = 150) String companyName,
            com.mecanico.users.entity.UserRole role
    ) {
    }

    public record RefreshRequest(@jakarta.validation.constraints.NotBlank String refreshToken) {
    }

    public record LogoutRequest(@jakarta.validation.constraints.NotBlank String refreshToken) {
    }

    public record VerificationRequest(@jakarta.validation.constraints.NotBlank String token) {}

    public record AuthResponse(
            String accessToken,
            String refreshToken,
            String tokenType,
            long expiresIn,
            UserDtos.UserResponse user
    ) {
    }
}
