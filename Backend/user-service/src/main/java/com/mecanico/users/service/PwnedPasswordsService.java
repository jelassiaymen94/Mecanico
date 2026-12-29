package com.mecanico.users.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.context.annotation.Lazy;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Locale;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Stream;

@Service
public class PwnedPasswordsService {

    private final RestClient restClient;
    private final boolean enabled;

    public PwnedPasswordsService(@Lazy RestTemplateBuilder restTemplateBuilder,
                                 @Value("${mecanico.pwned.enabled:true}") boolean enabled,
                                 @Value("${mecanico.pwned.api-base-url:https://api.pwnedpasswords.com/range/}") String apiBaseUrl) {
        this.enabled = enabled;
        this.restClient = RestClient.builder()
                .baseUrl(apiBaseUrl)
                .requestFactory(restTemplateBuilder.build().getRequestFactory())
                .build();
    }

    /**
     * Checks whether a plaintext password appears in the Have I Been Pwned breach corpus,
     * using the k-anonymity model: only the first 5 hex characters of the SHA-1 hash are
     * sent to the API, never the password or its full hash.
     *
     * @return true if the password has been pwned (breached), false otherwise / if disabled.
     */
    public boolean isPwned(String password) {
        if (!enabled || password == null || password.isBlank()) {
            return false;
        }
        try {
            String sha1 = sha1(password);
            String prefix = sha1.substring(0, 5).toUpperCase(Locale.ROOT);
            String suffix = sha1.substring(5).toUpperCase(Locale.ROOT);
            String body = restClient.get()
                    .uri(prefix)
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (req, res) -> {
                        throw new RestClientResponseException(
                                "Pwned Passwords API returned " + res.getStatusCode(),
                                res.getStatusCode(), res.getStatusText(), res.getHeaders(), null,
                                StandardCharsets.UTF_8);
                    })
                    .body(String.class);
            if (body == null || body.isBlank()) {
                return false;
            }
            Set<String> suffixes = parseSuffixes(body);
            return suffixes.contains(suffix);
        } catch (Exception e) {
            // Fail open: if the Pwned API is unreachable, do not block registration/password change.
            return false;
        }
    }

    private String sha1(String password) throws NoSuchAlgorithmException {
        MessageDigest digest = MessageDigest.getInstance("SHA-1");
        byte[] hash = digest.digest(password.getBytes(StandardCharsets.UTF_8));
        return bytesToHex(hash);
    }

    private String bytesToHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }

    private Set<String> parseSuffixes(String body) {
        Set<String> suffixes = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);
        Stream.of(body.split("\\r?\\n"))
                .map(String::trim)
                .filter(line -> !line.isBlank())
                .forEach(line -> {
                    String[] parts = line.split(":");
                    if (parts.length >= 2) {
                        suffixes.add(parts[0].trim());
                    }
                });
        return suffixes;
    }
}
