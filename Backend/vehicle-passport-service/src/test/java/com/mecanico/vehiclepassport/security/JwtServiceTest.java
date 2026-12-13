package com.mecanico.vehiclepassport.security;

import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.RSAPublicKey;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.Base64;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {

    private static final String SECRET = "test-secret-key-for-mecanico-jwt-tests-0123456789-abcdef";
    private static final String ISSUER = "http://localhost:8180/realms/mecanico";
    private static final String AUDIENCE = "mecanico-api";

    private static KeyPair keycloakKeys;
    private static KeyPair otherKeys;

    @BeforeAll
    static void generateKeys() throws Exception {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        keycloakKeys = generator.generateKeyPair();
        otherKeys = generator.generateKeyPair();
    }

    @Test
    void acceptsUsersServiceTokenSignedWithSharedSecret() {
        JwtService service = new JwtService(SECRET, ISSUER, AUDIENCE, provider(jwks("k1", keycloakKeys)));

        String token = Jwts.builder().subject("2").claim("email", "driver@mecanico.tn").claim("role", "DRIVER")
                .claim("name", "Yassine Trabelsi").expiration(inOneHour())
                .signWith(Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8))).compact();

        assertThat(service.authenticate(token))
                .isEqualTo(new AuthUser(2L, "driver@mecanico.tn", "DRIVER", "Yassine Trabelsi"));
    }

    @Test
    void acceptsKeycloakTokenAndMapsUserIdAndStrongestRealmRole() {
        JwtService service = new JwtService(SECRET, ISSUER, AUDIENCE, provider(jwks("k1", keycloakKeys)));

        String token = keycloakToken("k1", keycloakKeys, ISSUER, AUDIENCE, 4L,
                List.of("default-roles-mecanico", "CLIENT", "FLEET_MANAGER"));

        assertThat(service.authenticate(token))
                .isEqualTo(new AuthUser(4L, "fleet@mecanico.tn", "FLEET_MANAGER", "Nizar Gharbi"));
    }

    @Test
    void keycloakClientRoleBecomesDriver() {
        JwtService service = new JwtService(SECRET, ISSUER, AUDIENCE, provider(jwks("k1", keycloakKeys)));

        String token = keycloakToken("k1", keycloakKeys, ISSUER, AUDIENCE, 2L, List.of("CLIENT", "offline_access"));

        assertThat(service.authenticate(token).role()).isEqualTo("DRIVER");
    }

    @Test
    void rejectsKeycloakTokenFromAnotherIssuer() {
        JwtService service = new JwtService(SECRET, ISSUER, AUDIENCE, provider(jwks("k1", keycloakKeys)));

        String token = keycloakToken("k1", keycloakKeys, "http://evil/realms/mecanico", AUDIENCE, 1L, List.of("ADMIN"));

        assertThatThrownBy(() -> service.authenticate(token)).isInstanceOf(JwtException.class);
    }

    @Test
    void rejectsKeycloakTokenWithoutExpectedAudience() {
        JwtService service = new JwtService(SECRET, ISSUER, AUDIENCE, provider(jwks("k1", keycloakKeys)));

        String token = keycloakToken("k1", keycloakKeys, ISSUER, "account", 1L, List.of("ADMIN"));

        assertThatThrownBy(() -> service.authenticate(token)).isInstanceOf(JwtException.class);
    }

    @Test
    void rejectsKeycloakTokenWithoutUserId() {
        JwtService service = new JwtService(SECRET, ISSUER, AUDIENCE, provider(jwks("k1", keycloakKeys)));

        String token = keycloakToken("k1", keycloakKeys, ISSUER, AUDIENCE, null, List.of("ADMIN"));

        assertThatThrownBy(() -> service.authenticate(token)).isInstanceOf(JwtException.class);
    }

    @Test
    void rejectsTokenSignedWithForeignKeyUnderKnownKid() {
        JwtService service = new JwtService(SECRET, ISSUER, AUDIENCE, provider(jwks("k1", keycloakKeys)));

        String forged = keycloakToken("k1", otherKeys, ISSUER, AUDIENCE, 1L, List.of("ADMIN"));

        assertThatThrownBy(() -> service.authenticate(forged)).isInstanceOf(JwtException.class);
    }

    @Test
    void rejectsKeycloakTokensWhenKeycloakIsDisabled() {
        JwtService service = new JwtService(SECRET, ISSUER, AUDIENCE, (JwkKeyProvider) null);

        String token = keycloakToken("k1", keycloakKeys, ISSUER, AUDIENCE, 1L, List.of("ADMIN"));

        assertThat(service.isKeycloakEnabled()).isFalse();
        assertThatThrownBy(() -> service.authenticate(token)).isInstanceOf(JwtException.class);
    }

    @Test
    void reloadsJwksAfterKeyRotationButRateLimitsUnknownKids() {
        AtomicReference<String> published = new AtomicReference<>(jwks("old", otherKeys));
        AtomicInteger downloads = new AtomicInteger();
        AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-01-01T00:00:00Z"));
        Clock clock = new Clock() {
            @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
            @Override public Clock withZone(java.time.ZoneId zone) { return this; }
            @Override public Instant instant() { return now.get(); }
        };
        JwkKeyProvider keys = new JwkKeyProvider(() -> {
            downloads.incrementAndGet();
            return published.get();
        }, clock);
        JwtService service = new JwtService(SECRET, ISSUER, AUDIENCE, keys);

        assertThat(service.authenticate(keycloakToken("old", otherKeys, ISSUER, AUDIENCE, 1L, List.of()))
                .id()).isEqualTo(1L);

        // Keycloak rotates its key; the first token with the new kid within the window is refused...
        published.set(jwks("new", keycloakKeys));
        String rotated = keycloakToken("new", keycloakKeys, ISSUER, AUDIENCE, 2L, List.of());
        assertThatThrownBy(() -> service.authenticate(rotated)).isInstanceOf(JwtException.class);
        assertThat(downloads).hasValue(1);

        // ...and accepted once the refresh interval has elapsed.
        now.set(now.get().plus(JwkKeyProvider.MIN_REFRESH_INTERVAL));
        assertThat(service.authenticate(rotated).id()).isEqualTo(2L);
        assertThat(downloads).hasValue(2);
    }

    @Test
    void parseIgnoresEncryptionKeys() {
        String json = "{\"keys\":[" + jwk("enc-key", keycloakKeys, "enc") + "," + jwk("sig-key", keycloakKeys, "sig") + "]}";

        assertThat(JwkKeyProvider.parse(json)).containsOnlyKeys("sig-key");
    }

    // ------------------------------------------------------------------ helpers

    private static JwkKeyProvider provider(String jwksJson) {
        return new JwkKeyProvider(() -> jwksJson, Clock.systemUTC());
    }

    private static String keycloakToken(String kid, KeyPair keys, String issuer, String audience,
                                        Long userId, List<String> roles) {
        var builder = Jwts.builder().header().keyId(kid).and()
                .subject("7f1c2a52-6b0e-4b8e-9d0f-2f1a7c3e5d11")
                .issuer(issuer)
                .audience().add(audience).and()
                .claim("email", "fleet@mecanico.tn")
                .claim("name", "Nizar Gharbi")
                .claim("realm_access", Map.of("roles", roles))
                .expiration(inOneHour());
        if (userId != null) {
            builder.claim("user_id", userId);
        }
        return builder.signWith(keys.getPrivate()).compact();
    }

    private static String jwks(String kid, KeyPair keys) {
        return "{\"keys\":[" + jwk(kid, keys, "sig") + "]}";
    }

    private static String jwk(String kid, KeyPair keys, String use) {
        RSAPublicKey key = (RSAPublicKey) keys.getPublic();
        return "{\"kid\":\"" + kid + "\",\"kty\":\"RSA\",\"alg\":\"RS256\",\"use\":\"" + use + "\","
                + "\"n\":\"" + base64Url(key.getModulus()) + "\",\"e\":\"" + base64Url(key.getPublicExponent()) + "\"}";
    }

    private static String base64Url(BigInteger value) {
        byte[] bytes = value.toByteArray();
        if (bytes.length > 1 && bytes[0] == 0) {
            bytes = Arrays.copyOfRange(bytes, 1, bytes.length); // JWK uses the unsigned big-endian form
        }
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static Date inOneHour() {
        return new Date(System.currentTimeMillis() + 3_600_000);
    }
}
