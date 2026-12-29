package com.mecanico.users.service;

import com.mecanico.users.dto.AuthDtos;
import com.mecanico.users.entity.RefreshToken;
import com.mecanico.users.entity.User;
import com.mecanico.users.entity.UserRole;
import com.mecanico.users.entity.UserStatus;
import com.mecanico.users.exception.ApiException;
import com.mecanico.users.repository.RefreshTokenRepository;
import com.mecanico.users.repository.UserRepository;
import com.mecanico.users.security.JwtService;
import com.mecanico.users.service.PwnedPasswordsService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.UUID;

@Service
public class AuthService {

    private final UserRepository users;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final UserMapper mapper;
    private final PwnedPasswordsService pwnedPasswords;
    private final long refreshTokenDays;
    private final AuditService audit;
    private final TotpService totp;

    public AuthService(UserRepository users,
                       RefreshTokenRepository refreshTokens,
                       PasswordEncoder passwordEncoder,
                       JwtService jwtService,
                       UserMapper mapper,
                       PwnedPasswordsService pwnedPasswords,
                       AuditService audit,
                       TotpService totp,
                       @Value("${mecanico.security.jwt.refresh-token-days:7}") long refreshTokenDays) {
        this.users = users;
        this.refreshTokens = refreshTokens;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.mapper = mapper;
        this.pwnedPasswords = pwnedPasswords;
        this.audit = audit;
        this.totp = totp;
        this.refreshTokenDays = refreshTokenDays;
    }

    @Transactional
    public AuthDtos.AuthResponse register(AuthDtos.RegisterRequest request) {
        String email = normalizeEmail(request.email());
        if (users.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("An account already exists with this email");
        }
        String phone = normalizePhone(request.phone());
        if (phone != null && users.existsByPhone(phone)) {
            throw ApiException.conflict("An account already exists with this phone number");
        }
        validatePassword(request.password());
        if (pwnedPasswords.isPwned(request.password())) {
            throw ApiException.badRequest(
                    "This password has appeared in a known data breach. Please choose a different password.");
        }

        UserRole role = request.role() == null ? UserRole.DRIVER : request.role();
        if (role != UserRole.DRIVER && role != UserRole.PROVIDER) {
            throw ApiException.badRequest("Public registration is only available for DRIVER and PROVIDER accounts");
        }

        User user = new User();
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        user.setPhone(phone);
        user.setRole(role);
        user.setStatus(UserStatus.ACTIVE);
        user.setCompanyName(trimToNull(request.companyName()));
        user.setEmailVerified(false);
        User saved = users.save(user);
        return issueTokens(saved, null, null);
    }

    @Transactional
    public AuthDtos.AuthResponse login(AuthDtos.LoginRequest request, String userAgent, String ipAddress) {
        User user = users.findByEmailIgnoreCase(normalizeEmail(request.email()))
                .orElseThrow(() -> ApiException.unauthorized("Invalid email or password"));
        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(LocalDateTime.now())) {
            audit.record(user.getId(), "LOGIN_LOCKED", "Login blocked while account is locked", ipAddress, userAgent);
            throw ApiException.unauthorized("Too many failed attempts. Try again later.");
        }
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            user.setFailedLoginAttempts(user.getFailedLoginAttempts() + 1);
            if (user.getFailedLoginAttempts() >= 5) user.setLockedUntil(LocalDateTime.now().plusMinutes(15));
            users.save(user);
            audit.record(user.getId(), "LOGIN_FAILED", "Invalid password", ipAddress, userAgent);
            throw ApiException.unauthorized("Invalid email or password");
        }
        user.setFailedLoginAttempts(0); user.setLockedUntil(null);
        ensureCanLogin(user);
        if (totp.requires(user) && (request.totpCode() == null || !totp.validForUser(user, request.totpCode()))) {
            throw ApiException.unauthorized("A valid authenticator code is required");
        }
        user.setLastLoginAt(LocalDateTime.now());
        users.save(user);
        audit.record(user.getId(), "LOGIN_SUCCESS", "Password login succeeded", ipAddress, userAgent);
        return issueTokens(user, truncate(userAgent, 255), truncate(ipAddress, 64));
    }

    @Transactional
    public AuthDtos.AuthResponse refresh(String token) {
        RefreshToken stored = refreshTokens.findByTokenAndRevokedFalse(token)
                .orElseThrow(() -> ApiException.unauthorized("Invalid refresh token"));
        if (stored.getExpiresAt().isBefore(LocalDateTime.now())) {
            stored.setRevoked(true);
            refreshTokens.save(stored);
            throw ApiException.unauthorized("Refresh token expired, please log in again");
        }
        User user = stored.getUser();
        ensureCanLogin(user);
        stored.setRevoked(true);
        refreshTokens.save(stored);
        return issueTokens(user, stored.getUserAgent(), stored.getIpAddress());
    }

    @Transactional
    public void logout(String token) {
        refreshTokens.findByTokenAndRevokedFalse(token).ifPresent(stored -> {
            stored.setRevoked(true);
            refreshTokens.save(stored);
        });
    }

    private AuthDtos.AuthResponse issueTokens(User user, String userAgent, String ipAddress) {
        String accessToken = jwtService.generateAccessToken(user);
        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setUser(user);
        refreshToken.setToken(UUID.randomUUID().toString().replace("-", "")
                + UUID.randomUUID().toString().replace("-", ""));
        refreshToken.setExpiresAt(LocalDateTime.now().plusDays(refreshTokenDays));
        refreshToken.setUserAgent(userAgent);
        refreshToken.setIpAddress(ipAddress);
        refreshTokens.save(refreshToken);

        return new AuthDtos.AuthResponse(
                accessToken,
                refreshToken.getToken(),
                "Bearer",
                jwtService.getAccessTokenSeconds(),
                mapper.toUserResponse(user)
        );
    }

    private void ensureCanLogin(User user) {
        if (user.getStatus() == UserStatus.PENDING) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Your account is awaiting administrator approval");
        }
        if (user.getStatus() == UserStatus.SUSPENDED) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Your account has been suspended. Contact the administrator");
        }
        if (user.getStatus() == UserStatus.DISABLED) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Your account has been disabled");
        }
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

    private String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase();
    }

    private String normalizePhone(String phone) {
        return trimToNull(phone);
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private String truncate(String value, int max) {
        if (value == null) {
            return null;
        }
        return value.length() <= max ? value : value.substring(0, max);
    }
}
