package com.mecanico.vehiclepassport.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Header;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.ProtectedHeader;
import io.jsonwebtoken.UnsupportedJwtException;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Validates bearer tokens and maps them to an {@link AuthUser}.
 *
 * <p>Two issuers are supported:
 * <ul>
 *   <li><b>Users service</b> (HS256, shared {@code JWT_SECRET}): {@code sub} = user id,
 *       {@code role}, {@code email}, {@code name} claims.</li>
 *   <li><b>Keycloak</b> realm {@code mecanico} (RS256, keys from {@code KEYCLOAK_JWK_SET_URI}),
 *       enabled only when that URI is configured. The numeric user id comes from the
 *       {@code user_id} claim and the role from the realm roles.</li>
 * </ul>
 */
@Service
public class JwtService {

    /** Realm roles that matter to the services, strongest first. Anything else is a driver. */
    private static final List<String> ROLE_PRIORITY = List.of("ADMIN", "FLEET_MANAGER", "PROVIDER");
    private static final String DEFAULT_ROLE = "DRIVER";

    private final SecretKey secretKey;
    private final JwkKeyProvider keycloakKeys;
    private final String keycloakIssuer;
    private final String keycloakAudience;

    @Autowired
    public JwtService(@Value("${mecanico.security.jwt.secret}") String secret,
                      @Value("${mecanico.security.keycloak.issuer-uri:}") String keycloakIssuer,
                      @Value("${mecanico.security.keycloak.jwk-set-uri:}") String keycloakJwkSetUri,
                      @Value("${mecanico.security.keycloak.audience:mecanico-api}") String keycloakAudience) {
        this(secret, keycloakIssuer, keycloakAudience,
                isBlank(keycloakJwkSetUri) ? null : JwkKeyProvider.fromUri(keycloakJwkSetUri));
    }

    JwtService(String secret, String keycloakIssuer, String keycloakAudience, JwkKeyProvider keycloakKeys) {
        this.secretKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.keycloakIssuer = blankToNull(keycloakIssuer);
        this.keycloakAudience = blankToNull(keycloakAudience);
        this.keycloakKeys = keycloakKeys;
    }

    public boolean isKeycloakEnabled() {
        return keycloakKeys != null;
    }

    /**
     * Verifies the signature and expiry of {@code token} and returns the authenticated user.
     *
     * @throws JwtException if the token is invalid, expired or comes from an untrusted issuer
     */
    public AuthUser authenticate(String token) {
        Jws<Claims> jws = Jwts.parser().keyLocator(this::locateKey).build().parseSignedClaims(token);
        Claims claims = jws.getPayload();
        if (isHmac(jws.getHeader().getAlgorithm())) {
            return new AuthUser(Long.valueOf(claims.getSubject()), claims.get("email", String.class),
                    claims.get("role", String.class), claims.get("name", String.class));
        }
        return fromKeycloak(claims);
    }

    private Key locateKey(Header header) {
        if (!(header instanceof ProtectedHeader protectedHeader)) {
            throw new UnsupportedJwtException("Unsigned tokens are not accepted");
        }
        if (isHmac(protectedHeader.getAlgorithm())) {
            return secretKey;
        }
        if (keycloakKeys == null) {
            throw new UnsupportedJwtException("Keycloak tokens are not accepted (KEYCLOAK_JWK_SET_URI not set)");
        }
        // jjwt rejects the token if the key type does not match the declared algorithm.
        return keycloakKeys.find(protectedHeader.getKeyId());
    }

    private AuthUser fromKeycloak(Claims claims) {
        if (keycloakIssuer != null && !keycloakIssuer.equals(claims.getIssuer())) {
            throw new JwtException("Unexpected token issuer: " + claims.getIssuer());
        }
        Set<String> audience = claims.getAudience();
        if (keycloakAudience != null && (audience == null || !audience.contains(keycloakAudience))) {
            throw new JwtException("Token audience does not include " + keycloakAudience);
        }
        Object userId = claims.get("user_id");
        if (userId == null) {
            throw new JwtException("Keycloak token has no user_id claim");
        }
        String name = claims.get("name", String.class);
        if (isBlank(name)) {
            name = claims.get("preferred_username", String.class);
        }
        return new AuthUser(Long.valueOf(userId.toString()), claims.get("email", String.class),
                roleFrom(claims.get("realm_access")), name);
    }

    private static String roleFrom(Object realmAccess) {
        if (realmAccess instanceof Map<?, ?> access && access.get("roles") instanceof Collection<?> roles) {
            for (String role : ROLE_PRIORITY) {
                if (roles.contains(role)) {
                    return role;
                }
            }
        }
        return DEFAULT_ROLE;
    }

    private static boolean isHmac(String algorithm) {
        return algorithm != null && algorithm.startsWith("HS");
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private static String blankToNull(String value) {
        return isBlank(value) ? null : value;
    }
}
