package com.mecanico.users.service;

import com.mecanico.users.dto.AddressDtos;
import com.mecanico.users.dto.UserDtos;
import com.mecanico.users.entity.AddressLabel;
import com.mecanico.users.entity.User;
import com.mecanico.users.entity.UserAddress;
import com.mecanico.users.entity.UserRole;
import com.mecanico.users.entity.UserStatus;
import com.mecanico.users.entity.DriverLicense;
import com.mecanico.users.exception.ApiException;
import com.mecanico.users.repository.RefreshTokenRepository;
import com.mecanico.users.repository.UserAddressRepository;
import com.mecanico.users.repository.UserRepository;
import com.mecanico.users.repository.DriverLicenseRepository;
import com.mecanico.users.repository.NotificationPreferenceRepository;
import com.mecanico.users.entity.NotificationPreference;
import com.mecanico.users.security.AuthUser;
import com.mecanico.users.security.CurrentUser;
import com.mecanico.users.security.JwtService;
import com.mecanico.users.service.PwnedPasswordsService;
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
    private final PwnedPasswordsService pwnedPasswords;
    private final DriverLicenseRepository licenses;
    private final NotificationPreferenceRepository notificationPreferences;
    private final AuditService audit;
    private final JwtService jwtService;

    public UserService(UserRepository users,
                       UserAddressRepository addresses,
                       RefreshTokenRepository refreshTokens,
                       PasswordEncoder passwordEncoder,
                       CurrentUser currentUser,
                       UserMapper mapper,
                       PwnedPasswordsService pwnedPasswords,
                       DriverLicenseRepository licenses,
                       NotificationPreferenceRepository notificationPreferences,
                       AuditService audit,
                       JwtService jwtService) {
        this.users = users;
        this.addresses = addresses;
        this.refreshTokens = refreshTokens;
        this.passwordEncoder = passwordEncoder;
        this.currentUser = currentUser;
        this.mapper = mapper;
        this.pwnedPasswords = pwnedPasswords;
        this.licenses = licenses;
        this.notificationPreferences = notificationPreferences;
        this.audit = audit;
        this.jwtService = jwtService;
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
        user.setEmergencyContactName(trimToNull(request.emergencyContactName()));
        user.setEmergencyContactPhone(trimToNull(request.emergencyContactPhone()));
        user.setBloodType(trimToNull(request.bloodType()));
        return mapper.toUserResponse(users.save(user));
    }

    @Transactional
    public void changePassword(UserDtos.ChangePasswordRequest request) {
        User user = requireUser(currentUser.id());
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw ApiException.badRequest("Current password is incorrect");
        }
        validatePassword(request.newPassword());
        if (pwnedPasswords.isPwned(request.newPassword())) {
            throw ApiException.badRequest(
                    "This password has appeared in a known data breach. Please choose a different password.");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        users.save(user);
        refreshTokens.deleteByUserId(user.getId());
        audit.record(user.getId(), "PASSWORD_CHANGED", "Password changed", null, null);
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

    public Long currentUserId() { return currentUser.id(); }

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
        address.setAccessNotes(trimToNull(request.accessNotes()));
    }

    @Transactional(readOnly = true)
    public AddressDtos.DriverLicenseResponse myLicense() {
        return licenses.findByUserId(currentUser.id()).map(this::licenseResponse).orElse(null);
    }

    @Transactional
    public AddressDtos.DriverLicenseResponse saveLicense(AddressDtos.DriverLicenseRequest request) {
        if (request.expiryDate().isBefore(request.issueDate())) {
            throw ApiException.badRequest("License expiry date cannot be before issue date");
        }
        DriverLicense license = licenses.findByUserId(currentUser.id()).orElseGet(DriverLicense::new);
        if (license.getUser() == null) license.setUser(requireUser(currentUser.id()));
        license.setLicenseNumber(request.licenseNumber().trim());
        license.setCategories(request.categories().trim().toUpperCase());
        license.setIssueDate(request.issueDate());
        license.setExpiryDate(request.expiryDate());
        license.setNotification30Sent(false);
        license.setNotification7Sent(false);
        return licenseResponse(licenses.save(license));
    }

    @Transactional
    public void deleteLicense() { licenses.findByUserId(currentUser.id()).ifPresent(licenses::delete); }

    @Transactional(readOnly = true)
    public List<UserDtos.SessionResponse> sessions() {
        return refreshTokens.findAllByUserIdAndRevokedFalseAndExpiresAtAfterOrderByCreatedAtDesc(currentUser.id(), java.time.LocalDateTime.now())
                .stream().map(token -> new UserDtos.SessionResponse(token.getId(), browser(token.getUserAgent()),
                        operatingSystem(token.getUserAgent()), token.getIpAddress(), "Unknown",
                        token.getCreatedAt(), token.getCreatedAt(), false)).toList();
    }

    @Transactional
    public void revokeSession(Long id) {
        refreshTokens.findByIdAndUserId(id, currentUser.id()).ifPresent(token -> { token.setRevoked(true); refreshTokens.save(token); });
    }

    @Transactional
    public void revokeOtherSessions(String currentRefreshToken) {
        refreshTokens.findAllByUserIdAndRevokedFalseAndExpiresAtAfterOrderByCreatedAtDesc(currentUser.id(), java.time.LocalDateTime.now())
                .stream().filter(token -> !token.getToken().equals(currentRefreshToken)).forEach(token -> token.setRevoked(true));
    }

    private String browser(String agent) {
        if (agent == null) return "Unknown browser";
        if (agent.contains("Edg/")) return "Microsoft Edge";
        if (agent.contains("Chrome/")) return "Google Chrome";
        if (agent.contains("Firefox/")) return "Mozilla Firefox";
        if (agent.contains("Safari/")) return "Safari";
        return "Browser";
    }

    private String operatingSystem(String agent) {
        if (agent == null) return "Unknown OS";
        if (agent.contains("Windows")) return "Windows";
        if (agent.contains("Mac OS")) return "macOS";
        if (agent.contains("Android")) return "Android";
        if (agent.contains("iPhone") || agent.contains("iPad")) return "iOS";
        if (agent.contains("Linux")) return "Linux";
        return "Unknown OS";
    }

    private AddressDtos.DriverLicenseResponse licenseResponse(DriverLicense l) {
        return new AddressDtos.DriverLicenseResponse(l.getId(), l.getLicenseNumber(), l.getCategories(),
                l.getIssueDate(), l.getExpiryDate(), l.isNotification30Sent(), l.isNotification7Sent());
    }

    @Transactional(readOnly = true)
    public List<AddressDtos.ExpiringDriverLicense> expiringLicenses(LocalDate from, LocalDate to) {
        return licenses.findAllByExpiryDateBetween(from, to).stream().map(l ->
                new AddressDtos.ExpiringDriverLicense(l.getUser().getId(), l.getLicenseNumber(), l.getCategories(),
                        l.getExpiryDate(), l.isNotification30Sent(), l.isNotification7Sent())).toList();
    }

    @Transactional(readOnly = true)
    public UserDtos.NotificationPreferenceResponse notificationPreferences() {
        return notificationPreferenceResponse(notificationPreferences.findByUserId(currentUser.id()).orElseGet(() -> {
            NotificationPreference p = new NotificationPreference(); p.setUser(requireUser(currentUser.id())); return p;
        }));
    }

    @Transactional
    public UserDtos.NotificationPreferenceResponse saveNotificationPreferences(UserDtos.NotificationPreferenceRequest request) {
        if (request.quietStart() == null || request.quietEnd() == null || request.frequency() == null) {
            throw ApiException.badRequest("Quiet hours and alert frequency are required");
        }
        NotificationPreference p = notificationPreferences.findByUserId(currentUser.id()).orElseGet(NotificationPreference::new);
        if (p.getUser() == null) p.setUser(requireUser(currentUser.id()));
        p.setQuietStart(request.quietStart()); p.setQuietEnd(request.quietEnd()); p.setFrequency(request.frequency());
        p.setDocumentsExpiring(request.documentsExpiring()); p.setMaintenanceReminders(request.maintenanceReminders());
        p.setLicenseExpiring(request.licenseExpiring()); p.setSecurityLogins(request.securityLogins());
        return notificationPreferenceResponse(notificationPreferences.save(p));
    }

    private UserDtos.NotificationPreferenceResponse notificationPreferenceResponse(NotificationPreference p) {
        return new UserDtos.NotificationPreferenceResponse(p.getQuietStart(), p.getQuietEnd(), p.getFrequency(),
                p.isDocumentsExpiring(), p.isMaintenanceReminders(), p.isLicenseExpiring(), p.isSecurityLogins());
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
    public UserDtos.ImpersonationResponse impersonate(Long id) {
        if (!currentUser.isAdmin()) throw ApiException.forbidden("Administrator access required");
        User target = requireUser(id);
        audit.record(target.getId(), "IMPERSONATION_STARTED", "Administrator " + currentUser.id() + " impersonated this account", null, null);
        return new UserDtos.ImpersonationResponse(jwtService.generateAccessToken(target), jwtService.getAccessTokenSeconds(), mapper.toUserResponse(target), "IMPERSONATION: administrator session");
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
    public Map<String, Object> exportMyData() {
        User user = requireUser(currentUser.id());
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("profile", mapper.toUserResponse(user));
        data.put("addresses", myAddresses());
        data.put("driverLicense", myLicense());
        data.put("notificationPreferences", notificationPreferences());
        return data;
    }

    @Transactional
    public void deleteMyAccount() {
        User user = requireUser(currentUser.id());
        user.setFirstName("Deleted"); user.setLastName("User");
        user.setEmail("deleted+" + user.getId() + "@invalid.mecanico.tn");
        user.setPhone(null); user.setCompanyName(null); user.setBio(null); user.setAvatarUrl(null);
        user.setStatus(UserStatus.DISABLED); user.setEmailVerified(false);
        refreshTokens.deleteByUserId(user.getId()); addresses.deleteAll(addresses.findByUserIdOrderByDefaultAddressDescCreatedAtAsc(user.getId()));
        licenses.findByUserId(user.getId()).ifPresent(licenses::delete);
        users.save(user);
        audit.record(user.getId(), "ACCOUNT_DELETED", "Account anonymized and tokens revoked", null, null);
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
