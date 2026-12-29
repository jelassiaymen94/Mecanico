package com.mecanico.users.service;

import com.mecanico.users.entity.User;
import com.mecanico.users.entity.WebAuthnCredential;
import com.mecanico.users.repository.UserRepository;
import com.mecanico.users.repository.WebAuthnCredentialRepository;
import com.webauthn4j.WebAuthnManager;
import com.webauthn4j.converter.util.ObjectConverter;
import com.webauthn4j.credential.CredentialRecord;
import com.webauthn4j.credential.CredentialRecordImpl;
import com.webauthn4j.data.AuthenticationParameters;
import com.webauthn4j.data.AuthenticationRequest;
import com.webauthn4j.data.PublicKeyCredentialParameters;
import com.webauthn4j.data.PublicKeyCredentialType;
import com.webauthn4j.data.RegistrationData;
import com.webauthn4j.data.RegistrationParameters;
import com.webauthn4j.data.RegistrationRequest;
import com.webauthn4j.data.attestation.AttestationObject;
import com.webauthn4j.data.attestation.authenticator.AAGUID;
import com.webauthn4j.data.attestation.authenticator.AttestedCredentialData;
import com.webauthn4j.data.attestation.authenticator.COSEKey;
import com.webauthn4j.data.attestation.statement.COSEAlgorithmIdentifier;
import com.webauthn4j.data.attestation.statement.NoneAttestationStatement;
import com.webauthn4j.data.client.Origin;
import com.webauthn4j.data.client.challenge.DefaultChallenge;
import com.webauthn4j.data.extension.authenticator.AuthenticationExtensionsAuthenticatorOutputs;
import com.webauthn4j.data.extension.authenticator.RegistrationExtensionAuthenticatorOutput;
import com.webauthn4j.server.ServerProperty;
import com.webauthn4j.util.Base64UrlUtil;
import com.webauthn4j.util.exception.WebAuthnException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Server-side WebAuthn / Passkey support.
 * <p>
 * Registration flow: {@link #startRegistration} creates a challenge the client
 * passes to {@code navigator.credentials.create}; {@link #finishRegistration}
 * verifies the attestation and stores the credential.
 * <p>
 * Authentication flow: {@link #startAuthentication} creates a challenge the
 * client passes to {@code navigator.credentials.get}; {@link #finishAuthentication}
 * verifies the assertion.
 */
@Slf4j
@Service
public class WebAuthnService {

    private static final int CHALLENGE_BYTES = 32;
    private static final long CHALLENGE_TTL_MS = 5L * 60 * 1000; // 5 minutes

    private static final String PUBLIC_KEY_TYPE = "public-key";
    private static final String USER_VERIFICATION_PREFERRED = "preferred";
    private static final String RESIDENT_KEY_PREFERRED = "preferred";
    private static final String ATTESTATION_NONE = "none";

    private static final int COSE_ALG_ES256 = -7;
    private static final int COSE_ALG_RS256 = -257;

    private static final List<PublicKeyCredentialParameters> PUB_KEY_CRED_PARAMS = List.of(
            new PublicKeyCredentialParameters(PublicKeyCredentialType.PUBLIC_KEY, COSEAlgorithmIdentifier.ES256),
            new PublicKeyCredentialParameters(PublicKeyCredentialType.PUBLIC_KEY, COSEAlgorithmIdentifier.RS256));

    private static final List<PubKeyCredParam> CREATION_ALGORITHMS = List.of(
            new PubKeyCredParam(PUBLIC_KEY_TYPE, COSE_ALG_ES256),
            new PubKeyCredParam(PUBLIC_KEY_TYPE, COSE_ALG_RS256));

    private final String rpId;
    private final String rpName;
    private final Origin origin;
    private final WebAuthnManager webAuthnManager;
    private final ObjectConverter objectConverter;
    private final UserRepository users;
    private final WebAuthnCredentialRepository credentials;
    private final SecureRandom secureRandom = new SecureRandom();
    private final ChallengeStore challenges = new ChallengeStore();

    public WebAuthnService(@Value("${mecanico.webauthn.rp-id:localhost}") String rpId,
                           @Value("${mecanico.webauthn.rp-name:Mecanico}") String rpName,
                           @Value("${mecanico.webauthn.origin:http://localhost:4200}") String origin,
                           UserRepository users,
                           WebAuthnCredentialRepository credentials) {
        this.rpId = rpId;
        this.rpName = rpName;
        this.origin = new Origin(origin);
        this.users = users;
        this.credentials = credentials;
        this.objectConverter = new ObjectConverter();
        this.webAuthnManager = WebAuthnManager.createNonStrictWebAuthnManager(this.objectConverter);
        log.info("WebAuthn initialized: rpId={} rpName={} origin={}", rpId, rpName, origin);
    }

    /* ========================================================================
     * REGISTRATION
     * ======================================================================== */

    /**
     * Begins passkey registration for the given user. Returns the
     * {@code PublicKeyCredentialCreationOptions} payload to forward to the browser,
     * plus a challenge id the client must echo back in {@link #finishRegistration}.
     */
    public RegistrationStartResponse startRegistration(Long userId, String username, String displayName) {
        User user = users.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        byte[] challenge = newChallenge();

        List<CredentialDescriptor> excludeCredentials = credentials.findByUserId(userId).stream()
                .map(credential -> new CredentialDescriptor(PUBLIC_KEY_TYPE, credential.getCredentialId()))
                .toList();

        // The browser wants user.id as a base64url-encoded opaque handle (<= 64 bytes).
        String userHandle = Base64UrlUtil.encodeToString(
                String.valueOf(user.getId()).getBytes(StandardCharsets.UTF_8));

        PublicKeyCredentialCreationOptions options = new PublicKeyCredentialCreationOptions(
                new RpEntity(rpId, rpName),
                new UserEntity(userHandle, username, displayName),
                Base64UrlUtil.encodeToString(challenge),
                CREATION_ALGORITHMS,
                CHALLENGE_TTL_MS,
                ATTESTATION_NONE,
                new AuthenticatorSelection(RESIDENT_KEY_PREFERRED, USER_VERIFICATION_PREFERRED),
                excludeCredentials);

        String challengeId = UUID.randomUUID().toString();
        challenges.putRegistration(challengeId, challenge, user.getId());

        return new RegistrationStartResponse(challengeId, options);
    }

    /**
     * Completes passkey registration. Verifies the attestation and persists the
     * new credential for the user.
     */
    @Transactional
    public WebAuthnCredential finishRegistration(Long userId, String username,
                                                 String clientDataJsonBase64Url,
                                                 String attestationObjectBase64Url,
                                                 String challengeId) {
        User user = users.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Entry entry = challenges.consumeRegistration(challengeId, userId);
        if (entry == null) {
            throw new IllegalStateException("Registration challenge not found or expired");
        }

        byte[] clientDataJSON = Base64UrlUtil.decode(clientDataJsonBase64Url);
        byte[] attestationObject = Base64UrlUtil.decode(attestationObjectBase64Url);

        RegistrationRequest registrationRequest = new RegistrationRequest(attestationObject, clientDataJSON);
        RegistrationParameters registrationParameters = new RegistrationParameters(
                serverProperty(entry.challenge()), PUB_KEY_CRED_PARAMS, false, true);

        RegistrationData registrationData;
        try {
            registrationData = webAuthnManager.verify(registrationRequest, registrationParameters);
        } catch (WebAuthnException e) {
            log.warn("Passkey registration verification failed for user {}: {}", userId, e.getMessage());
            throw new IllegalStateException("Passkey attestation verification failed", e);
        }

        AttestationObject verifiedAttestation = registrationData.getAttestationObject();
        AttestedCredentialData attestedCredentialData = verifiedAttestation == null
                ? null
                : verifiedAttestation.getAuthenticatorData().getAttestedCredentialData();
        if (attestedCredentialData == null) {
            throw new IllegalStateException("No public key credential returned by attestation");
        }

        byte[] credentialId = attestedCredentialData.getCredentialId();
        byte[] publicKey = objectConverter.getCborConverter().writeValueAsBytes(attestedCredentialData.getCOSEKey());
        int signCount = (int) verifiedAttestation.getAuthenticatorData().getSignCount();

        WebAuthnCredential stored = new WebAuthnCredential(
                user,
                Base64UrlUtil.encodeToString(credentialId),
                Base64UrlUtil.encodeToString(publicKey),
                signCount,
                "Passkey (" + username + ")");
        return credentials.save(stored);
    }

    /* ========================================================================
     * AUTHENTICATION
     * ======================================================================== */

    /**
     * Begins passkey authentication. Returns the
     * {@code PublicKeyCredentialRequestOptions} payload plus a challenge id.
     */
    public AuthenticationStartResponse startAuthentication(String username) {
        User user = users.findByEmailIgnoreCase(username)
                .orElseThrow(() -> new IllegalArgumentException("Unknown user"));

        List<WebAuthnCredential> userCredentials = credentials.findByUserId(user.getId());
        if (userCredentials.isEmpty()) {
            throw new IllegalStateException("No passkey registered for this user");
        }

        byte[] challenge = newChallenge();

        List<CredentialDescriptor> allowCredentials = userCredentials.stream()
                .map(credential -> new CredentialDescriptor(PUBLIC_KEY_TYPE, credential.getCredentialId()))
                .toList();

        PublicKeyCredentialRequestOptions options = new PublicKeyCredentialRequestOptions(
                Base64UrlUtil.encodeToString(challenge),
                rpId,
                CHALLENGE_TTL_MS,
                allowCredentials,
                USER_VERIFICATION_PREFERRED);

        String challengeId = UUID.randomUUID().toString();
        challenges.putAuthentication(challengeId, challenge, user.getId());

        return new AuthenticationStartResponse(challengeId, options, user.getId());
    }

    /**
     * Completes passkey authentication. Verifies the assertion and returns the
     * authenticated user (and marks the used credential).
     */
    @Transactional
    public User finishAuthentication(String username,
                                     String clientDataJsonBase64Url,
                                     String authenticatorDataBase64Url,
                                     String signatureBase64Url,
                                     String userHandleBase64Url,
                                     String challengeId) {
        User user = users.findByEmailIgnoreCase(username)
                .orElseThrow(() -> new IllegalArgumentException("Unknown user"));

        Entry entry = challenges.consumeAuthentication(challengeId, user.getId());
        if (entry == null) {
            throw new IllegalStateException("Authentication challenge not found or expired");
        }

        byte[] clientDataJSON = Base64UrlUtil.decode(clientDataJsonBase64Url);
        byte[] authenticatorData = Base64UrlUtil.decode(authenticatorDataBase64Url);
        byte[] signature = Base64UrlUtil.decode(signatureBase64Url);
        byte[] userHandle = userHandleBase64Url == null || userHandleBase64Url.isBlank()
                ? null
                : Base64UrlUtil.decode(userHandleBase64Url);

        byte[] expectedUserHandle = String.valueOf(user.getId()).getBytes(StandardCharsets.UTF_8);
        if (userHandle != null && !Arrays.equals(userHandle, expectedUserHandle)) {
            throw new IllegalStateException("Assertion user handle does not match user");
        }

        List<WebAuthnCredential> userCredentials = credentials.findByUserId(user.getId());
        if (userCredentials.isEmpty()) {
            throw new IllegalStateException("No passkey registered for this user");
        }

        List<byte[]> allowCredentials = userCredentials.stream()
                .map(credential -> Base64UrlUtil.decode(credential.getCredentialId()))
                .toList();
        ServerProperty serverProperty = serverProperty(entry.challenge());

        // The client does not echo the credential id, so try each passkey registered to the user.
        for (WebAuthnCredential stored : userCredentials) {
            byte[] credentialId = Base64UrlUtil.decode(stored.getCredentialId());
            AuthenticationRequest authenticationRequest = new AuthenticationRequest(
                    credentialId, userHandle, authenticatorData, clientDataJSON, signature);
            CredentialRecord credentialRecord = toCredentialRecord(stored, credentialId);
            AuthenticationParameters authenticationParameters = new AuthenticationParameters(
                    serverProperty, credentialRecord, allowCredentials, false, true);
            try {
                webAuthnManager.verify(authenticationRequest, authenticationParameters);
                // WebAuthn4J stores the counter presented in the assertion on the credential record.
                stored.setSignCount((int) credentialRecord.getCounter());
                stored.markUsed();
                credentials.save(stored);
                return user;
            } catch (WebAuthnException e) {
                log.debug("Assertion did not verify with passkey {}: {}", stored.getId(), e.getMessage());
            }
        }

        throw new IllegalStateException("Assertion verification failed");
    }

    private CredentialRecord toCredentialRecord(WebAuthnCredential stored, byte[] credentialId) {
        byte[] publicKeyBytes = Base64UrlUtil.decode(stored.getPublicKey());
        COSEKey coseKey = objectConverter.getCborConverter().readValue(publicKeyBytes, COSEKey.class);
        if (coseKey == null) {
            throw new IllegalStateException("Stored passkey has no public key");
        }

        AttestedCredentialData attestedCredentialData =
                new AttestedCredentialData(AAGUID.ZERO, credentialId, coseKey);
        long counter = stored.getSignCount() == null ? 0L : stored.getSignCount();

        return new CredentialRecordImpl(
                new NoneAttestationStatement(),
                null,
                null,
                null,
                counter,
                attestedCredentialData,
                new AuthenticationExtensionsAuthenticatorOutputs<RegistrationExtensionAuthenticatorOutput>(),
                null,
                null,
                null);
    }

    private byte[] newChallenge() {
        byte[] challenge = new byte[CHALLENGE_BYTES];
        secureRandom.nextBytes(challenge);
        return challenge;
    }

    private ServerProperty serverProperty(byte[] challenge) {
        return new ServerProperty(origin, rpId, new DefaultChallenge(challenge));
    }

    /* ========================================================================
     * CHALLENGE STORE (in-memory, short-lived)
     * ======================================================================== */

    static class ChallengeStore {
        private final Map<String, Entry> registration = new ConcurrentHashMap<>();
        private final Map<String, Entry> authentication = new ConcurrentHashMap<>();

        void putRegistration(String challengeId, byte[] challenge, Long userId) {
            put(registration, challengeId, challenge, userId);
        }

        void putAuthentication(String challengeId, byte[] challenge, Long userId) {
            put(authentication, challengeId, challenge, userId);
        }

        Entry consumeRegistration(String challengeId, Long userId) {
            return consume(registration, challengeId, userId);
        }

        Entry consumeAuthentication(String challengeId, Long userId) {
            return consume(authentication, challengeId, userId);
        }

        private static void put(Map<String, Entry> store, String challengeId, byte[] challenge, Long userId) {
            long now = Instant.now().toEpochMilli();
            store.values().removeIf(entry -> entry.isExpired(now));
            store.put(challengeId, new Entry(now + CHALLENGE_TTL_MS, challenge, userId));
        }

        private static Entry consume(Map<String, Entry> store, String challengeId, Long userId) {
            if (challengeId == null) {
                return null;
            }
            Entry entry = store.get(challengeId);
            long now = Instant.now().toEpochMilli();
            if (entry == null || entry.isExpired(now) || !entry.belongsTo(userId)) {
                return null;
            }
            return store.remove(challengeId, entry) ? entry : null;
        }
    }

    static final class Entry {
        private final long expiresAt;
        private final byte[] challenge;
        private final Long userId;

        Entry(long expiresAt, byte[] challenge, Long userId) {
            this.expiresAt = expiresAt;
            this.challenge = challenge;
            this.userId = userId;
        }

        boolean isExpired(long now) {
            return expiresAt < now;
        }

        boolean belongsTo(Long candidateUserId) {
            return userId != null && userId.equals(candidateUserId);
        }

        byte[] challenge() {
            return challenge;
        }
    }

    /* ========================================================================
     * RESPONSE DTOs
     * ======================================================================== */

    public record RegistrationStartResponse(String challengeId,
                                            PublicKeyCredentialCreationOptions publicKeyCredentialCreationOptions) {
    }

    public record AuthenticationStartResponse(String challengeId,
                                              PublicKeyCredentialRequestOptions publicKeyCredentialRequestOptions,
                                              Long userId) {
    }

    public record PublicKeyCredentialCreationOptions(RpEntity rp,
                                                     UserEntity user,
                                                     String challenge,
                                                     List<PubKeyCredParam> pubKeyCredParams,
                                                     long timeout,
                                                     String attestation,
                                                     AuthenticatorSelection authenticatorSelection,
                                                     List<CredentialDescriptor> excludeCredentials) {
    }

    public record PublicKeyCredentialRequestOptions(String challenge,
                                                    String rpId,
                                                    long timeout,
                                                    List<CredentialDescriptor> allowCredentials,
                                                    String userVerification) {
    }

    public record RpEntity(String id, String name) {
    }

    public record UserEntity(String id, String name, String displayName) {
    }

    public record PubKeyCredParam(String type, int alg) {
    }

    public record AuthenticatorSelection(String residentKey, String userVerification) {
    }

    public record CredentialDescriptor(String type, String id) {
    }
}
