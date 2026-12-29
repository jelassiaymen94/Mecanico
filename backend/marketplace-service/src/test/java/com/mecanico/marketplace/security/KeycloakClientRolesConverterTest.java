package com.mecanico.marketplace.security;

import org.junit.jupiter.api.Test;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class KeycloakClientRolesConverterTest {

    private final KeycloakClientRolesConverter converter = new KeycloakClientRolesConverter("mecanico-api");

    @Test
    void mapsClientRolesToPrefixedAuthorities() {
        Jwt jwt = jwtWithResourceAccess(Map.of(
                "mecanico-api", Map.of("roles", List.of("admin", "user")),
                "other-client", Map.of("roles", List.of("ignored"))));

        Collection<GrantedAuthority> authorities = converter.convert(jwt);

        assertThat(authorities)
                .extracting(GrantedAuthority::getAuthority)
                .containsExactlyInAnyOrder("ROLE_admin", "ROLE_user");
    }

    @Test
    void returnsNoAuthoritiesWhenResourceAccessIsMissing() {
        Jwt jwt = Jwt.withTokenValue("token")
                .header("alg", "none")
                .subject("ahmed")
                .build();

        assertThat(converter.convert(jwt)).isEmpty();
    }

    @Test
    void returnsNoAuthoritiesForAnotherClient() {
        Jwt jwt = jwtWithResourceAccess(Map.of("gateway", Map.of("roles", List.of("admin"))));

        assertThat(converter.convert(jwt)).isEmpty();
    }

    private Jwt jwtWithResourceAccess(Map<String, Object> resourceAccess) {
        return Jwt.withTokenValue("token")
                .header("alg", "none")
                .subject("ahmed")
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(60))
                .claim("resource_access", resourceAccess)
                .build();
    }
}
