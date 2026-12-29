package com.mecanico.users.dto;

import com.mecanico.users.entity.AddressLabel;

import java.math.BigDecimal;

public final class AddressDtos {

    private AddressDtos() {
    }

    public record AddressRequest(
            AddressLabel label,
            @jakarta.validation.constraints.Size(max = 160) String fullName,
            @jakarta.validation.constraints.Size(max = 30) String phone,
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 255) String street,
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 100) String city,
            @jakarta.validation.constraints.Size(max = 100) String governorate,
            @jakarta.validation.constraints.Size(max = 20) String postalCode,
            @jakarta.validation.constraints.Size(max = 80) String country,
            BigDecimal latitude,
            BigDecimal longitude,
            boolean defaultAddress,
            @jakarta.validation.constraints.Size(max = 500) String accessNotes
    ) {
    }

    public record AddressResponse(
            Long id,
            String label,
            String fullName,
            String phone,
            String street,
            String city,
            String governorate,
            String postalCode,
            String country,
            BigDecimal latitude,
            BigDecimal longitude,
            boolean defaultAddress,
            java.time.LocalDateTime createdAt,
            String accessNotes
    ) {
    }

    public record DriverLicenseRequest(
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 80) String licenseNumber,
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Pattern(regexp = "[ABCD](?:,[ABCD])*") String categories,
            @jakarta.validation.constraints.NotNull java.time.LocalDate issueDate,
            @jakarta.validation.constraints.NotNull java.time.LocalDate expiryDate
    ) {}

    public record DriverLicenseResponse(
            Long id, String licenseNumber, String categories,
            java.time.LocalDate issueDate, java.time.LocalDate expiryDate,
            boolean notification30Sent, boolean notification7Sent
    ) {}

    public record ExpiringDriverLicense(Long userId, String licenseNumber, String categories,
                                        java.time.LocalDate expiryDate, boolean notification30Sent,
                                        boolean notification7Sent) {}
}
