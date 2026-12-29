package com.mecanico.users.controller;

import com.mecanico.users.dto.AuthDtos;
import com.mecanico.users.entity.RefreshToken;
import com.mecanico.users.entity.User;
import com.mecanico.users.repository.RefreshTokenRepository;
import com.mecanico.users.repository.UserRepository;
import com.mecanico.users.security.JwtService;
import com.mecanico.users.service.UserMapper;
import com.mecanico.users.service.WebAuthnService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.time.LocalDateTime;
import java.util.UUID;

@RestController
@RequestMapping("/api/auth/webauthn")
public class WebAuthnController {

    private final WebAuthnService webAuthnService;
    private final UserRepository users;
    private final RefreshTokenRepository refreshTokens;
    private final JwtService jwtService;
    private final UserMapper mapper;
    private final long refreshTokenDays;

    public WebAuthnController(WebAuthnService webAuthnService,
                              UserRepository users,
                              RefreshTokenRepository refreshTokens,
                              JwtService jwtService,
                              UserMapper mapper,
                              @org.springframework.beans.factory.annotation.Value("${mecanico.security.jwt.refresh-token-days:7}") long refreshTokenDays) {
        this.webAuthnService = webAuthnService;
        this.users = users;
        this.refreshTokens = refreshTokens;
        this.jwtService = jwtService;
        this.mapper = mapper;
        this.refreshTokenDays = refreshTokenDays;
    }

    /**
     * Start passkey registration for the currently authenticated user.
     */
    @PostMapping("/register/start")
    public ResponseEntity<WebAuthnService.RegistrationStartResponse> registerStart(Principal principal) {
        User user = requireUser(principal);
        WebAuthnService.RegistrationStartResponse start = webAuthnService.startRegistration(
                user.getId(), user.getEmail(), user.getFullName());
        return ResponseEntity.ok(start);
    }

    /**
     * Finish passkey registration. Body contains the client attestation response.
     */
    @PostMapping("/register/finish")
    public ResponseEntity<Void> registerFinish(Principal principal,
                                               @Valid @RequestBody RegisterFinishRequest request) {
        User user = requireUser(principal);
        webAuthnService.finishRegistration(
                user.getId(), user.getEmail(),
                request.clientDataJson(), request.attestationObject(), request.challengeId());
        return ResponseEntity.status(HttpStatus.NO_CONTENT).build();
    }

    /**
     * Start passkey authentication. Body: { username }.
     */
    @PostMapping("/authenticate/start")
    public ResponseEntity<WebAuthnService.AuthenticationStartResponse> authenticateStart(
            @Valid @RequestBody AuthenticateStartRequest request) {
        WebAuthnService.AuthenticationStartResponse start =
                webAuthnService.startAuthentication(request.username());
        return ResponseEntity.ok(start);
    }

    /**
     * Finish passkey authentication. On success issues a JWT access + refresh token
     * (same shape as a normal login) so the client can establish a session.
     */
    @PostMapping("/authenticate/finish")
    public ResponseEntity<AuthDtos.AuthResponse> authenticateFinish(
            HttpServletRequest http,
            @Valid @RequestBody AuthenticateFinishRequest request) {
        User user = webAuthnService.finishAuthentication(
                request.username(),
                request.clientDataJson(),
                request.authenticatorData(),
                request.signature(),
                request.userHandle(),
                request.challengeId());
        user.setLastLoginAt(LocalDateTime.now());
        users.save(user);
        AuthDtos.AuthResponse response = issueTokens(
                user, truncate(http.getHeader("User-Agent"), 255), truncate(clientIp(http), 64));
        return ResponseEntity.ok(response);
    }

    private User requireUser(Principal principal) {
        if (principal == null) {
            throw new org.springframework.security.access.AccessDeniedException("Authentication required");
        }
        return users.findByEmailIgnoreCase(principal.getName())
                .orElseThrow(() -> new org.springframework.security.access.AccessDeniedException("User not found"));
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

    private String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }

    private String truncate(String value, int max) {
        if (value == null) {
            return null;
        }
        return value.length() <= max ? value : value.substring(0, max);
    }

    public record RegisterFinishRequest(
            String challengeId,
            String clientDataJson,
            String attestationObject
    ) {
    }

    public record AuthenticateStartRequest(
            String username
    ) {
    }

    public record AuthenticateFinishRequest(
            String challengeId,
            String username,
            String clientDataJson,
            String authenticatorData,
            String signature,
            String userHandle
    ) {
    }
}
