# Docker & Keycloak — Marketplace & Dispatch

Scope: `marketplace-service` (port 8085) and `dispatch-service` (port 8086) of the Mecanico
platform. This document covers their Docker packaging, the `docker-compose.yml` stack
(MySQL, Keycloak, Mailpit, Eureka, API Gateway, Marketplace, Dispatch) and the Keycloak
OAuth2 Resource Server configuration.

The advanced features added on top of this stack (OSRM road maps, Mailpit email
confirmations, WebSocket chat) are documented in
[`advanced-features.md`](advanced-features.md).

## 1. Files added

| File | Purpose |
|---|---|
| `docker-compose.yml` | Multi-container stack (build + run) |
| `docker/keycloak/mecanico-realm.json` | Realm export auto-imported by Keycloak (`--import-realm`) |
| `Backend/marketplace-service/Dockerfile` + `.dockerignore` | Image for Marketplace (Java 17, port 8085) |
| `Backend/dispatch-service/Dockerfile` + `.dockerignore` | Image for Dispatch (Java 17, port 8086) |
| `Backend/eureka-server/Dockerfile` + `.dockerignore` | Image for Eureka (Java 21, port 8761) |
| `Backend/api-gateway/Dockerfile` + `.dockerignore` | Image for the Gateway (Java 21, port 8084) |
| `SecurityConfig` + `KeycloakClientRolesConverter` in both services | OAuth2 Resource Server + Keycloak role mapping |
| `SecurityIntegrationTest` + `KeycloakClientRolesConverterTest` in both services | Automated tests |

Each Dockerfile uses the same two-stage pattern as the existing team services:

1. **Build stage** — `maven:3.9-eclipse-temurin-17` (or `-21`): `mvn dependency:go-offline`,
   copy `src`, `mvn -DskipTests package`.
2. **Runtime stage** — `eclipse-temurin:17-jre` (or `21-jre`): copy the jar and run it with
   `JAVA_OPTS=-XX:MaxRAMPercentage=75`.

## 2. Stack overview

```mermaid
flowchart LR
    subgraph host["Host (browser / Postman)"]
        U["User / Postman"]
    end

    subgraph compose["docker-compose (network mecanico)"]
        KC["keycloak :8099<br/>realm mecanico"]
        MY["mysql :3306<br/>mecanico_marketplace_db<br/>mecanico_dispatch_db"]
        EU["eureka-server :8761"]
        GW["api-gateway :8084"]
        MS["marketplace-service :8085"]
        DS["dispatch-service :8086"]
        MP["mailpit :1025 SMTP / :8025 UI"]
    end

    U -->|"GET/POST /api/v1/... :8084"| GW
    U -->|"WebSocket /ws/chat :8084"| GW
    U -->|"token :8099"| KC
    GW -->|"lb://marketplace-service"| MS
    GW -->|"lb:ws://marketplace-service"| MS
    GW -->|"lb://dispatch-service"| DS
    EU -.->|"discovery"| GW
    EU -.->|"discovery"| MS
    EU -.->|"discovery"| DS
    MS --> MY
    DS --> MY
    MS -->|"JWKS (internal)"| KC
    DS -->|"JWKS (internal)"| KC
    MS -->|"SMTP (confirmation emails)"| MP
    DS -->|"SMTP (confirmation emails)"| MP
```

## 3. Quick start (Docker)

Prerequisite: Docker Desktop with Compose v2.

```bash
docker compose up -d --build
docker compose ps
```

| URL | Description |
|---|---|
| http://localhost:8761 | Eureka dashboard (`MARKETPLACE-SERVICE`, `DISPATCH-SERVICE`, `MECANICO-API-GATEWAY` registered) |
| http://localhost:8084 | API Gateway (e.g. `/api/v1/listings`, `/api/v1/providers`) |
| http://localhost:8085/swagger-ui.html | Marketplace Swagger UI (direct) |
| http://localhost:8086/swagger-ui.html | Dispatch Swagger UI (direct) |
| http://localhost:8099 | Keycloak administration console (`admin` / `admin` by default) |
| http://localhost:8025 | Mailpit web inbox (confirmation emails sent by Marketplace and Dispatch; SMTP on `localhost:1025`) |
| `localhost:3307` | MySQL from the host (`root` / `mecanico` by default); 3307 avoids the local MySQL on 3306 |

The two SQL scripts `Database/03_mecanico_marketplace_db.sql` and
`Database/04_mecanico_dispatch_db.sql` are mounted into `/docker-entrypoint-initdb.d/`:
they create the two databases on the first start, then **Flyway** creates the tables
(marketplace `V1` + `V2` for contact email and chat, dispatch `V1` + `V2` seed + `V3` for
routing geometry and contact email).

Environment overrides (optional, via a root `.env` file that is git-ignored):

| Variable | Default | Used by |
|---|---|---|
| `MYSQL_ROOT_PASSWORD` | `mecanico` | mysql, marketplace, dispatch |
| `KEYCLOAK_ADMIN` | `admin` | Keycloak bootstrap admin |
| `KEYCLOAK_ADMIN_PASSWORD` | `admin` | Keycloak bootstrap admin |

Stop and remove everything: `docker compose down` (add `-v` to also delete the database and
Keycloak volumes).

> Never expose these development defaults in production: override the passwords and the
> client secret, and use `start` instead of `start-dev`.

## 4. Keycloak realm

`docker/keycloak/mecanico-realm.json` is imported automatically on the first start
(`start-dev --import-realm`, mounted at `/opt/keycloak/data/import`).

| Element | Value |
|---|---|
| Realm | `mecanico` |
| Client | `mecanico-api` (confidential) — secret `mecanico-api-secret` |
| Flows | Standard flow ON, Direct access grants ON (password grant for Postman/demo), Service accounts roles ON (client credentials) |
| Client roles | `admin`, `user` |
| User `ahmed` | password `ahmed`, client role **`admin`** |
| User `amine` | password `amine`, client role **`user`** |

Roles appear in the token under `resource_access.mecanico-api.roles`:

```json
{
  "iss": "http://localhost:8099/realms/mecanico",
  "preferred_username": "ahmed",
  "resource_access": {
    "mecanico-api": { "roles": ["admin"] }
  }
}
```

Keycloak is configured with `KC_HOSTNAME=http://localhost:8099` so the issuer (`iss`) is
always `http://localhost:8099/realms/mecanico`, regardless of the host used to reach the
token endpoint. This is what the services validate.

### Getting a token (curl / Postman)

Password grant (Direct Access Grants, as in the course atelier):

```bash
curl -X POST http://localhost:8099/realms/mecanico/protocol/openid-connect/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=password" \
  -d "client_id=mecanico-api" \
  -d "client_secret=mecanico-api-secret" \
  -d "username=ahmed" \
  -d "password=ahmed"
```

- `ahmed` → `resource_access.mecanico-api.roles = ["admin"]`
- `amine` → `resource_access.mecanico-api.roles = ["user"]`
- `grant_type=client_credentials` (with client id/secret) → service-account token **without**
  `mecanico-api` roles.

In Postman: *Authorization → OAuth 2.0 → Grant Type: Password Credentials*, Access Token URL
`http://localhost:8099/realms/mecanico/protocol/openid-connect/token`, Client ID
`mecanico-api`, Client Secret `mecanico-api-secret`, username/password of the demo user.

## 5. How the services validate the token

Both services are **OAuth2 Resource Servers** (`spring-boot-starter-security` +
`spring-boot-starter-oauth2-resource-server` + `spring-security-oauth2-jose`).

`application.yml`:

```yaml
spring:
  security:
    oauth2:
      resourceserver:
        jwt:
          issuer-uri:  ${KEYCLOAK_ISSUER_URI:http://localhost:8099/realms/mecanico}
          jwk-set-uri: ${KEYCLOAK_JWK_SET_URI:http://localhost:8099/realms/mecanico/protocol/openid-connect/certs}
app:
  security:
    keycloak:
      client-id: ${KEYCLOAK_CLIENT_ID:mecanico-api}
```

| Variable | Docker Compose value | Role |
|---|---|---|
| `KEYCLOAK_ISSUER_URI` | `http://localhost:8099/realms/mecanico` | Must equal the token `iss` claim (public URL) |
| `KEYCLOAK_JWK_SET_URI` | `http://keycloak:8099/realms/mecanico/protocol/openid-connect/certs` | Public keys fetched over the internal Docker network |
| `KEYCLOAK_CLIENT_ID` | `mecanico-api` | Where roles are read: `resource_access.<client-id>.roles` |

Why two URLs? Inside Docker the service reaches Keycloak at `http://keycloak:8099`, but the
token was issued for `http://localhost:8099`; checking `iss` against the public URL and
fetching keys from the internal URL avoids the classic `401` issuer mismatch. The keys are
fetched lazily on the first token validation, so the services start even when Keycloak is
not running yet.

`SecurityConfig` (same structure in both services):

- stateless session, CSRF disabled, CORS enabled;
- `@EnableMethodSecurity` so `@PreAuthorize("hasRole('admin')")` can be used;
- `.oauth2ResourceServer(oauth2 -> oauth2.jwt(jwt -> jwt.jwtAuthenticationConverter(...)))`;
- `KeycloakClientRolesConverter` maps `resource_access.mecanico-api.roles` to authorities
  `admin → ROLE_admin`, `user → ROLE_user`; the principal name is `preferred_username`.

The OpenAPI configuration declares the `bearerAuth` HTTP/JWT security scheme, so Swagger UI
(`/swagger-ui.html`) shows the **Authorize** button.

## 6. Access rules — current phase vs final phase

**Current phase (applied):** `SecurityConfig` uses `.anyRequest().permitAll()`. There are
**no restrictions** yet, so the existing front-ends and demo calls work without a token.
A valid token is still parsed and its roles are available; an invalid, expired or tampered
token is rejected with `401 Unauthorized` by the resource server.

Verified against Keycloak 26.3.1 (token issued by the `mecanico` realm) on both services:

| Request | Result |
|---|---|
| No `Authorization` header | `200` (permitAll phase) |
| `Bearer <ahmed token>` (role admin) | `200` |
| `Bearer <amine token>` (role user) | `200` |
| `Bearer <service-account token>` (no client role) | `200` |
| `Bearer <tampered signature>` | `401 invalid_token` |
| `Bearer not-a-jwt` | `401` |
| `/actuator/health`, `/swagger-ui.html`, `/v3/api-docs` | `200` |

**Final phase (to be enabled on request):** rule C — all requests authenticated, with role
checks only on the sensitive endpoints through `@PreAuthorize`, for example:

- public: `/actuator/health`, `/actuator/info`, `/v3/api-docs/**`, `/swagger-ui/**`, `OPTIONS`;
- read endpoints: role `user` or `admin`;
- write endpoints and admin moderation (`PATCH /api/v1/listings/{id}/verify|reject`):
  role `admin` only.

When this phase is enabled:
- `anyRequest().permitAll()` is replaced by `anyRequest().authenticated()` + the role rules;
- a malformed/tampered token stays `401`, a valid token without the required role becomes
  `403 Forbidden`;
- the hub front-end (`marketplace-portal`) must send `Authorization: Bearer <token>` on
  marketplace/dispatch calls (it currently sends none).

## 7. Running the services locally (without Docker)

The defaults in `application.yml` target `http://localhost:8099`, so the services work with a
local Keycloak started on port 8099 (distribution `bin/kc.bat start-dev --import-realm
--http-port=8099` with the realm file copied to `data/import/`, or a single
`docker run` of `quay.io/keycloak/keycloak:26.3.1`).

```powershell
# Keycloak (Docker only, without the full compose stack)
docker run -d --name mecanico-keycloak -p 8099:8099 `
  -e KC_BOOTSTRAP_ADMIN_USERNAME=admin -e KC_BOOTSTRAP_ADMIN_PASSWORD=admin `
  -e KC_HOSTNAME=http://localhost:8099 -e KC_HTTP_ENABLED=true `
  -v "${PWD}/docker/keycloak:/opt/keycloak/data/import:ro" `
  quay.io/keycloak/keycloak:26.3.1 start-dev --import-realm --http-port=8099

# Then the existing launcher
.\start-all.ps1 -BackendOnly
```

Without Keycloak running, the services still start and answer requests (permitAll phase);
only requests that carry a `Bearer` token need Keycloak's JWKS endpoint.

## 8. Tests

`mvn test` in each service:

| Test | Marketplace | Dispatch |
|---|---|---|
| Existing tests (integration + services) | 9 | 9 |
| `KeycloakClientRolesConverterTest` (role mapping: admin/user, missing claim, other client) | 3 | 3 |
| `SecurityIntegrationTest` (anonymous allowed, malformed token 401, converter bean, + CORS preflight on marketplace) | 4 | 3 |
| **Total** | **16** | **15** |

## 9. Publishing images / KillerCoda (optional, course atelier)

```bash
docker compose build
docker tag mecanico/marketplace-service:1.0 <dockerhub-user>/mecanico-marketplace-service:1.0
docker tag mecanico/dispatch-service:1.0    <dockerhub-user>/mecanico-dispatch-service:1.0
docker tag mecanico/eureka-server:1.0       <dockerhub-user>/mecanico-eureka-server:1.0
docker tag mecanico/api-gateway:1.0         <dockerhub-user>/mecanico-api-gateway:1.0
docker login
docker push <dockerhub-user>/mecanico-marketplace-service:1.0
docker push <dockerhub-user>/mecanico-dispatch-service:1.0
docker push <dockerhub-user>/mecanico-eureka-server:1.0
docker push <dockerhub-user>/mecanico-api-gateway:1.0
```

For a remote host (e.g. KillerCoda), remove every `build:` block, replace the image names by
the pushed ones, and note that `KC_HOSTNAME` / `KEYCLOAK_ISSUER_URI` must match the public
URL of Keycloak.

## 10. Troubleshooting

| Symptom | Fix |
|---|---|
| `401` with a freshly issued token | Check `KEYCLOAK_ISSUER_URI` equals the `iss` claim of the token and that the services can reach `KEYCLOAK_JWK_SET_URI` |
| `401` and logs say `Connection refused` to Keycloak | Keycloak is not started or `KC_HOSTNAME`/port mismatch |
| Token has no `resource_access.mecanico-api` | User is missing the client role (Keycloak → Users → Role mapping → Assign role → `mecanico-api`), or the wrong client is used |
| Port 8099 or 8084 already used | Stop the conflicting process or change the mapping (keep `KC_HOSTNAME` consistent) |
| Port 3306 already used | Nothing to do: MySQL is exposed on host port `3307`; containers use `mysql:3306` |
| MySQL data needs a reset after changing the SQL scripts | `docker compose down -v` then `docker compose up -d --build` (init scripts only run on a fresh volume) |
