package com.mecanico.vehiclepassport.security;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.JwtException;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.math.BigInteger;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.spec.RSAPublicKeySpec;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.function.Supplier;

/**
 * Resolves Keycloak signing keys (JWKS) by key id.
 *
 * <p>Keys are cached in memory. An unknown {@code kid} (e.g. after a key rotation in Keycloak)
 * triggers a reload, rate-limited to one reload per {@link #MIN_REFRESH_INTERVAL} so that forged
 * tokens cannot be used to flood Keycloak.
 */
public class JwkKeyProvider {

    static final Duration MIN_REFRESH_INTERVAL = Duration.ofSeconds(30);
    private static final Duration HTTP_TIMEOUT = Duration.ofSeconds(5);
    private static final ObjectMapper MAPPER = new ObjectMapper();

    private final Supplier<String> jwksSource;
    private final Clock clock;
    private volatile Map<String, PublicKey> keys = Map.of();
    private Instant lastRefresh;

    public JwkKeyProvider(Supplier<String> jwksSource, Clock clock) {
        this.jwksSource = jwksSource;
        this.clock = clock;
    }

    /** Provider that downloads the JWKS document from Keycloak's {@code .../protocol/openid-connect/certs}. */
    public static JwkKeyProvider fromUri(String jwkSetUri) {
        HttpClient client = HttpClient.newBuilder().connectTimeout(HTTP_TIMEOUT).build();
        HttpRequest request = HttpRequest.newBuilder(URI.create(jwkSetUri)).timeout(HTTP_TIMEOUT).GET().build();
        return new JwkKeyProvider(() -> {
            try {
                HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
                if (response.statusCode() != 200) {
                    throw new IllegalStateException("JWKS endpoint returned HTTP " + response.statusCode());
                }
                return response.body();
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException("Interrupted while loading JWKS", e);
            }
        }, Clock.systemUTC());
    }

    public PublicKey find(String kid) {
        if (kid == null || kid.isBlank()) {
            throw new JwtException("Token header has no key id (kid)");
        }
        PublicKey key = keys.get(kid);
        if (key == null) {
            key = reloadFor(kid);
        }
        if (key == null) {
            throw new JwtException("Unknown signing key id: " + kid);
        }
        return key;
    }

    private synchronized PublicKey reloadFor(String kid) {
        PublicKey key = keys.get(kid); // another thread may have reloaded meanwhile
        if (key != null) {
            return key;
        }
        Instant now = clock.instant();
        if (lastRefresh != null && now.isBefore(lastRefresh.plus(MIN_REFRESH_INTERVAL))) {
            return null;
        }
        lastRefresh = now;
        try {
            keys = parse(jwksSource.get());
        } catch (RuntimeException e) {
            throw new JwtException("Unable to load Keycloak signing keys: " + e.getMessage(), e);
        }
        return keys.get(kid);
    }

    /** Extracts the RSA signature keys of a JWKS document, indexed by {@code kid}. */
    static Map<String, PublicKey> parse(String jwksJson) {
        try {
            JsonNode root = MAPPER.readTree(jwksJson);
            KeyFactory factory = KeyFactory.getInstance("RSA");
            Map<String, PublicKey> result = new HashMap<>();
            for (JsonNode jwk : root.path("keys")) {
                String use = jwk.path("use").asText("sig");
                if (!"RSA".equals(jwk.path("kty").asText()) || !"sig".equals(use) || !jwk.hasNonNull("kid")) {
                    continue;
                }
                BigInteger modulus = new BigInteger(1, Base64.getUrlDecoder().decode(jwk.path("n").asText()));
                BigInteger exponent = new BigInteger(1, Base64.getUrlDecoder().decode(jwk.path("e").asText()));
                result.put(jwk.get("kid").asText(), factory.generatePublic(new RSAPublicKeySpec(modulus, exponent)));
            }
            return Map.copyOf(result);
        } catch (IOException e) {
            throw new UncheckedIOException("Invalid JWKS document", e);
        } catch (GeneralSecurityException | IllegalArgumentException e) {
            throw new IllegalStateException("Invalid RSA key in JWKS document", e);
        }
    }
}
