package com.mecanico.users.service;

import com.mecanico.users.dto.AddressDtos;
import com.mecanico.users.dto.UserDtos;
import com.mecanico.users.entity.AddressLabel;
import com.mecanico.users.entity.User;
import com.mecanico.users.entity.UserAddress;
import com.mecanico.users.entity.UserRole;
import com.mecanico.users.entity.UserStatus;
import com.mecanico.users.exception.ApiException;
import com.mecanico.users.repository.RefreshTokenRepository;
import com.mecanico.users.repository.UserAddressRepository;
import com.mecanico.users.repository.UserRepository;
import com.mecanico.users.security.AuthUser;
import com.mecanico.users.security.CurrentUser;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class UserService {

    private final UserRepository users;
    private final UserAddressRepository addresses;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordEncoder passwordEncoder;
    private final CurrentUser currentUser;
    private final UserMapper mapper;

    public UserService(UserRepository users,
                       UserAddressRepository addresses,
                       RefreshTokenRepository refreshTokens,
                       PasswordEncoder passwordEncoder,
                       CurrentUser currentUser,
                       UserMapper mapper) {
        this.users = users;
        this.addresses = addresses;
        this.refreshTokens = refreshTokens;
        this.passwordEncoder = passwordEncoder;
        this.currentUser = currentUser;
        this.mapper = mapper;
    }

    // ---------------------------------------------------------------- profile

    @Transactional(readOnly = true)
    public UserDtos.UserResponse me() {
        return mapper.toUserResponse(requireUser(currentUser.id()));
    }

    @Transactional
    public UserDtos.UserResponse updateProfile(UserDtos.UpdateProfileRequest request) {
        User user = requireUser(currentUser.id());
        String phone = trimToNull(request.phone());
        if (phone != null && users.existsByPhoneAndIdNot(phone, user.getId())) {
            throw ApiException.conflict("This phone number is already used by another account");
        }
        if (request.dateOfBirth() != null && request.dateOfBirth().isAfter(LocalDate.now())) {
            throw ApiException.badRequest("Date of birth cannot be in the future");
        }
        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        user.setPhone(phone);
        user.setAvatarUrl(trimToNull(request.avatarUrl()));
        user.setCompanyName(trimToNull(request.companyName()));
        user.setBio(trimToNull(request.bio()));
        user.setDateOfBirth(request.dateOfBirth());
        return mapper.toUserResponse(users.save(user));
    }

    @Transactional
    public void changePassword(UserDtos.ChangePasswordRequest request) {
        User user = requireUser(currentUser.id());
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw ApiException.badRequest("Current password is incorrect");
        }
        validatePassword(request.newPassword());
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        users.save(user);
        refreshTokens.deleteByUserId(user.getId());
    }

    // ---------------------------------------------------------------- addresses

    @Transactional(readOnly = true)
    public List<AddressDtos.AddressResponse> myAddresses() {
        return addresses.findByUserIdOrderByDefaultAddressDescCreatedAtAsc(currentUser.id())
                .stream().map(mapper::toAddressResponse).toList();
    }

    @Transactional
    public AddressDtos.AddressResponse addAddress(AddressDtos.AddressRequest request) {
        User user = requireUser(currentUser.id());
        long count = addresses.countByUserId(user.getId());
        boolean makeDefault = request.defaultAddress() || count == 0;
        if (makeDefault) {
            clearDefaults(user.getId());
        }
        UserAddress address = new UserAddress();
        address.setUser(user);
        applyAddress(address, request);
        address.setDefaultAddress(makeDefault);
        return mapper.toAddressResponse(addresses.save(address));
    }

    @Transactional
    public AddressDtos.AddressResponse updateAddress(Long id, AddressDtos.AddressRequest request) {
        UserAddress address = requireAddress(id);
        applyAddress(address, request);
        if (request.defaultAddress()) {
            clearDefaults(currentUser.id());
            address.setDefaultAddress(true);
        }
        return mapper.toAddressResponse(addresses.save(address));
    }

    @Transactional
    public void deleteAddress(Long id) {
        UserAddress address = requireAddress(id);
        boolean wasDefault = address.isDefaultAddress();
        addresses.delete(address);
        if (wasDefault) {
            List<UserAddress> remaining = addresses.findByUserIdOrderByDefaultAddressDescCreatedAtAsc(currentUser.id());
            if (!remaining.isEmpty()) {
                UserAddress first = remaining.get(0);
                first.setDefaultAddress(true);
                addresses.save(first);
            }
        }
    }

    @Transactional
    public AddressDtos.AddressResponse setDefaultAddress(Long id) {
        UserAddress address = requireAddress(id);
        clearDefaults(currentUser.id());
        address.setDefaultAddress(true);
        return mapper.toAddressResponse(addresses.save(address));
    }

    private UserAddress requireAddress(Long id) {
        return addresses.findByIdAndUserId(id, currentUser.id())
                .orElseThrow(() -> ApiException.notFound("Address not found"));
    }

    private void clearDefaults(Long userId) {
        List<UserAddress> current = addresses.findByUserIdOrderByDefaultAddressDescCreatedAtAsc(userId);
        current.stream().filter(UserAddress::isDefaultAddress).forEach(a -> a.setDefaultAddress(false));
        addresses.saveAll(current);
    }

    private void applyAddress(UserAddress address, AddressDtos.AddressRequest request) {
        address.setLabel(request.label() == null ? AddressLabel.HOME : request.label());
        address.setFullName(trimToNull(request.fullName()));
        address.setPhone(trimToNull(request.phone()));
        address.setStreet(request.street().trim());
        address.setCity(request.city().trim());
        address.setGovernorate(trimToNull(request.governorate()));
        address.setPostalCode(trimToNull(request.postalCode()));
        address.setCountry(request.country() == null || request.country().isBlank()
                ? "Tunisia" : request.country().trim());
        address.setLatitude(request.latitude());
        address.setLongitude(request.longitude());
    }

    // ---------------------------------------------------------------- administration

    @Transactional(readOnly = true)
    public UserDtos.PageResponse<UserDtos.UserResponse> search(String search, UserRole role, UserStatus status,
                                                                int page, int size) {
        Specification<User> spec = (root, query, cb) -> cb.conjunction();
        if (search != null && !search.isBlank()) {
            String pattern = "%" + search.trim().toLowerCase() + "%";
            spec = spec.and((root, query, cb) -> cb.or(
                    cb.like(cb.lower(root.get("email")), pattern),
                    cb.like(cb.lower(root.get("firstName")), pattern),
                    cb.like(cb.lower(root.get("lastName")), pattern),
                    cb.like(cb.lower(root.get("phone")), pattern),
                    cb.like(cb.lower(root.get("companyName")), pattern)
            ));
        }
        if (role != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("role"), role));
        }
        if (status != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("status"), status));
        }
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<User> result = users.findAll(spec, pageable);
        return UserDtos.PageResponse.from(result.map(mapper::toUserResponse));
    }

    @Transactional(readOnly = true)
    public UserDtos.UserResponse adminGet(Long id) {
        return mapper.toUserResponse(requireUser(id));
    }

    @Transactional
    public UserDtos.UserResponse adminCreate(UserDtos.AdminCreateUserRequest request) {
        String email = request.email().trim().toLowerCase();
        if (users.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("An account already exists with this email");
        }
        String phone = trimToNull(request.phone());
        if (phone != null && users.existsByPhone(phone)) {
            throw ApiException.conflict("An account already exists with this phone number");
        }
        validatePassword(request.password());
        User user = new User();
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        user.setPhone(phone);
        user.setRole(request.role());
        user.setStatus(request.status() == null ? UserStatus.ACTIVE : request.status());
        user.setCompanyName(trimToNull(request.companyName()));
        user.setEmailVerified(true);
        return mapper.toUserResponse(users.save(user));
    }

    @Transactional
    public UserDtos.UserResponse adminUpdate(Long id, UserDtos.AdminUpdateUserRequest request) {
        User user = requireUser(id);
        AuthUser actor = currentUser.require();
        String phone = trimToNull(request.phone());
        if (phone != null && users.existsByPhoneAndIdNot(phone, id)) {
            throw ApiException.conflict("This phone number is already used by another account");
        }
        if (request.dateOfBirth() != null && request.dateOfBirth().isAfter(LocalDate.now())) {
            throw ApiException.badRequest("Date of birth cannot be in the future");
        }
        if (actor.id().equals(id)) {
            if (request.role() != user.getRole() || request.status() != user.getStatus()) {
                throw ApiException.forbidden("You cannot change your own role or status");
            }
        }
        if (user.getRole() == UserRole.ADMIN && request.role() != UserRole.ADMIN && users.countByRole(UserRole.ADMIN) <= 1) {
            throw ApiException.badRequest("At least one administrator account must remain");
        }
        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        user.setPhone(phone);
        user.setAvatarUrl(trimToNull(request.avatarUrl()));
        user.setCompanyName(trimToNull(request.companyName()));
        user.setBio(trimToNull(request.bio()));
        user.setDateOfBirth(request.dateOfBirth());
        user.setRole(request.role());
        user.setStatus(request.status());
        if (request.status() != UserStatus.ACTIVE) {
            refreshTokens.deleteByUserId(user.getId());
        }
        return mapper.toUserResponse(users.save(user));
    }

    @Transactional
    public UserDtos.UserResponse updateRole(Long id, UserRole role) {
        User user = requireUser(id);
        if (currentUser.id().equals(id)) {
            throw ApiException.forbidden("You cannot change your own role");
        }
        if (user.getRole() == UserRole.ADMIN && role != UserRole.ADMIN && users.countByRole(UserRole.ADMIN) <= 1) {
            throw ApiException.badRequest("At least one administrator account must remain");
        }
        user.setRole(role);
        return mapper.toUserResponse(users.save(user));
    }

    @Transactional
    public UserDtos.UserResponse updateStatus(Long id, UserStatus status) {
        User user = requireUser(id);
        if (currentUser.id().equals(id)) {
            throw ApiException.forbidden("You cannot change your own status");
        }
        user.setStatus(status);
        if (status != UserStatus.ACTIVE) {
            refreshTokens.deleteByUserId(user.getId());
        }
        return mapper.toUserResponse(users.save(user));
    }

    @Transactional
    public void deleteUser(Long id) {
        User user = requireUser(id);
        if (currentUser.id().equals(id)) {
            throw ApiException.forbidden("You cannot delete your own account");
        }
        if (user.getRole() == UserRole.ADMIN && users.countByRole(UserRole.ADMIN) <= 1) {
            throw ApiException.badRequest("The last administrator account cannot be deleted");
        }
        user.setStatus(UserStatus.DISABLED);
        refreshTokens.deleteByUserId(id);
        users.save(user);
    }

    @Transactional(readOnly = true)
    public UserDtos.UserStatsResponse stats() {
        Map<String, Long> byRole = new LinkedHashMap<>();
        for (UserRole role : UserRole.values()) {
            byRole.put(role.name(), 0L);
        }
        users.countGroupedByRole().forEach(row -> byRole.put(((UserRole) row[0]).name(), (Long) row[1]));

        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (UserStatus status : UserStatus.values()) {
            byStatus.put(status.name(), 0L);
        }
        users.countGroupedByStatus().forEach(row -> byStatus.put(((UserStatus) row[0]).name(), (Long) row[1]));

        return new UserDtos.UserStatsResponse(
                users.count(),
                users.countByStatus(UserStatus.ACTIVE),
                users.countByStatus(UserStatus.PENDING),
                users.countByStatus(UserStatus.SUSPENDED),
                byRole,
                byStatus
        );
    }

    @Transactional(readOnly = true)
    public UserDtos.InternalUserResponse internalUser(Long id) {
        return mapper.toInternalResponse(requireUser(id));
    }

    @Transactional(readOnly = true)
    public boolean internalExists(Long id) {
        return users.existsById(id);
    }

    // ---------------------------------------------------------------- helpers

    public User requireUser(Long id) {
        return users.findById(id).orElseThrow(() -> ApiException.notFound("User not found"));
    }

    private void validatePassword(String password) {
        if (password == null || password.length() < 8
                || password.chars().noneMatch(Character::isUpperCase)
                || password.chars().noneMatch(Character::isLowerCase)
                || password.chars().noneMatch(Character::isDigit)) {
            throw ApiException.badRequest(
                    "Password must be at least 8 characters and contain an uppercase letter, a lowercase letter and a digit");
        }
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
