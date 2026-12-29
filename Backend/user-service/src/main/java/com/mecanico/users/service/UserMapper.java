package com.mecanico.users.service;

import com.mecanico.users.dto.AddressDtos;
import com.mecanico.users.dto.UserDtos;
import com.mecanico.users.entity.User;
import com.mecanico.users.entity.UserAddress;
import org.springframework.stereotype.Component;

@Component
public class UserMapper {

    public UserDtos.UserResponse toUserResponse(User user) {
        return new UserDtos.UserResponse(
                user.getId(),
                user.getEmail(),
                user.getFirstName(),
                user.getLastName(),
                user.getFullName().replaceAll("\\s+", " ").trim(),
                user.getPhone(),
                user.getRole().name(),
                user.getStatus().name(),
                user.getAvatarUrl(),
                user.getCompanyName(),
                user.getBio(),
                user.getDateOfBirth(),
                user.isEmailVerified(),
                user.getLastLoginAt(),
                user.getCreatedAt(),
                user.getEmergencyContactName(),
                user.getEmergencyContactPhone(),
                user.getBloodType()
        );
    }

    public AddressDtos.AddressResponse toAddressResponse(UserAddress address) {
        return new AddressDtos.AddressResponse(
                address.getId(),
                address.getLabel().name(),
                address.getFullName(),
                address.getPhone(),
                address.getStreet(),
                address.getCity(),
                address.getGovernorate(),
                address.getPostalCode(),
                address.getCountry(),
                address.getLatitude(),
                address.getLongitude(),
                address.isDefaultAddress(),
                address.getCreatedAt(),
                address.getAccessNotes()
        );
    }

    public UserDtos.InternalUserResponse toInternalResponse(User user) {
        return new UserDtos.InternalUserResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName().replaceAll("\\s+", " ").trim(),
                user.getRole().name(),
                user.getStatus().name()
        );
    }
}
