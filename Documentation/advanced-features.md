# Advanced features - Real maps, Email confirmations & WebSocket chat

Scope: `marketplace-service` (port 8085), `dispatch-service` (port 8086), the
`marketplace-portal` Angular app (port 4202) and the gateway routes (port 8084).

Three features were added on top of the Docker + Keycloak packaging documented in
[`docker-keycloak.md`](docker-keycloak.md):

1. **Real road maps** for dispatch (OSRM routing, stored geometry, marker following the road).
2. **Email confirmations** for listings (create / update / delete) and dispatch requests (create).
3. **Small WebSocket chat** between buyers and sellers (REST history + live delivery).

Everything described as "implemented" below exists in the repository and is covered by the
automated tests listed in section 5. The limits and the security phase-2 items are listed in
section 6 so nothing is oversold during the defence.

---

## 1. Real road maps (dispatch + OSRM)

### 1.1 Backend

| Piece | Role |
|---|---|
| `dispatch-service/.../service/RoutingService.java` | Calls an OSRM-compatible server (`GET {base}/route/v1/driving/{lng},{lat};{lng},{lat}?overview=full&geometries=geojson&steps=false`) with the Java `HttpClient`. Converts GeoJSON `[lng, lat]` pairs to `RoutePoint(lat, lng)`. |
| `dispatch-service/.../dto/RoutePoint.java`, `RouteResult.java`, `RoutePreviewResponse.java` | Routing DTOs (`source` is `OSRM` or `DIRECT`). |
| `dispatch-service/.../util/RouteCodec.java` | Serialises / deserialises the route geometry as JSON for the `assignment.route_geometry` column (Jackson). |
| `dispatch-service/.../entity/Assignment.java` | New columns: `routing_source` (`OSRM` / `DIRECT`), `route_geometry` (JSON polyline), `initial_eta_minutes` (ETA computed once at assignment, used by tracking). |
| `dispatch-service/.../service/ProviderService.java` | `routePreview(providerId, targetLat, targetLng)` uses the provider position as start and the target as end. |
| `dispatch-service/.../controller/ProviderController.java` | `GET /api/v1/providers/{id}/route-preview?targetLat=..&targetLng=..`. |
| `dispatch-service/.../service/ServiceRequestService.java` | `assign(...)` computes the road route provider -> pickup, stores it on the assignment and sets distance / ETA / routing source from it. |
| `dispatch-service/.../service/TrackingService.java` | `advance(...)` moves the provider along the stored polyline by distance fraction (not a straight line). Legacy assignments without geometry still fall back to linear interpolation. ETA = `initialEtaMinutes * (1 - fraction)`, rounded up, minimum 1. |
| `db/migration/V3__add_routing_geometry_and_contact_email.sql` | Adds `contact_email` on `service_request` and the three routing columns on `assignment`. |

Routing configuration (`dispatch-service/src/main/resources/application.yml`):

```yaml
app:
  routing:
    osrm-base-urls: ${DISPATCH_ROUTING_OSRM_URLS:https://router.project-osrm.org,https://routing.openstreetmap.de/routed-car}
    timeout-ms: ${DISPATCH_ROUTING_TIMEOUT_MS:4000}
```

Fallback policy: servers are tried in order; the first valid OSRM response wins. If every
server fails (offline, timeout, quota, `NoRoute`), or the list is empty, `RoutingService`
returns a straight-line `DIRECT` route with the haversine distance and the
`app.dispatch.average-speed-kmh` speed (30 km/h by default). Dispatch and tracking therefore
never break when the public OSRM demo servers are unreachable.

### 1.2 Frontend (`marketplace-portal`)

- `features/dispatch/models/dispatch.models.ts` - `RoutePointApi`, `RoutePreviewApi`,
  `AssignmentApi.routingSource` / `AssignmentApi.route`, `ServiceRequestApi.contactEmail`,
  `DispatchRequest.contactEmail`.
- `features/dispatch/services/dispatch.service.ts` - `getRoutePreview(providerId, target)` and
  `contactEmail` in `createServiceRequest`.
- `features/dispatch/pages/dispatch-page/*` - when a provider is selected, the page calls
  `route-preview` and stores `previewRoute` / `previewRouteSource`. When the assignment is
  confirmed, it stores the assigned route (`assignedRoute`) and `routingSource`. A note under
  the confirmation bar tells whether the preview is a real OSRM route or the `DIRECT` fallback,
  and the tracking card explains the routing source.
- `features/dispatch/components/dispatch-map/dispatch-map.component.ts` - Leaflet 1.9.4 + OSM
  tiles:
  - selected provider: draws the OSRM preview polyline, or a dashed straight line while loading
    / when routing is unavailable;
  - tracking: draws the full assigned road polyline (pale underlay) and the remaining part
    from the current position to the pickup (orange). The current segment is found by planar
    distance to each polyline segment;
  - the moving marker is positioned from the SSE `trackingPosition` and therefore follows the
    road geometry produced by the backend.

Note: the map tiles still require internet access to `tile.openstreetmap.org`; the routing
itself runs server-side.

---

## 2. Email confirmations

### 2.1 Data model and validation

- `listing.contact_email VARCHAR(180) NULL` (marketplace `V2` migration +
  `Listing` / `ListingRequest` / `ListingResponse`). Optional `@Email @Size(max=180)`.
- `service_request.contact_email VARCHAR(180) NULL` (dispatch `V3` migration +
  `ServiceRequest` / `ServiceRequestCreateRequest` / `ServiceRequestResponse`). Same
  validation.
- On listing update, `contactEmail = null` keeps the previously stored email; sending an
  empty string clears it. On creation, blank is normalised to `null`.
- No lookup across microservices is done (`user-service` is not involved); the email is simply
  stored with the request that carries it.

### 2.2 Sending logic

Both services have the same small components:

| Component | Role |
|---|---|
| `service/EmailService.java` | Sends a `SimpleMailMessage` through Spring's `JavaMailSender`. Skips + logs when the recipient is blank or `app.mail.enabled=false`. Catches `MailException` and logs a warning: a mail failure never fails the business operation (best-effort, synchronous). |
| `service/ListingEmailNotifier.java` | Builds the three French listing emails. |
| `service/DispatchEmailNotifier.java` | Builds the French dispatch request confirmation email. |

Events that send an email today:

| Service | Event | Trigger |
|---|---|---|
| Marketplace | Listing created | `ListingService.create` |
| Marketplace | Listing updated | `ListingService.update` |
| Marketplace | Listing deleted | `ListingService.delete` |
| Dispatch | Service request created | `ServiceRequestService.create` |

Nothing is sent when `contactEmail` is empty. Status changes after a dispatch request
(assign / start / arrive / complete / cancel) do not send emails yet.

Local development uses **Mailpit** in `docker-compose.yml` (`axllent/mailpit:v1.35`):
SMTP on `localhost:1025`, web inbox on <http://localhost:8025>. Tests set
`app.mail.enabled: false` (`application-test.yml`) so no SMTP server is needed and the skipped
emails are visible in the test logs.

Configuration (both services, values overridable by environment variables):

```yaml
spring:
  mail:
    host: ${MAIL_HOST:localhost}
    port: ${MAIL_PORT:1025}
    username: ${MAIL_USERNAME:}
    password: ${MAIL_PASSWORD:}
    properties:
      mail:
        smtp:
          auth: ${MAIL_SMTP_AUTH:false}
          starttls:
            enable: ${MAIL_SMTP_STARTTLS:false}
          connectiontimeout: ${MAIL_TIMEOUT_MS:3000}
          timeout: ${MAIL_TIMEOUT_MS:3000}
          writetimeout: ${MAIL_TIMEOUT_MS:3000}
app:
  mail:
    enabled: ${MAIL_ENABLED:true}
    from: ${MAIL_FROM:no-reply@mecanico.tn}
```

### 2.3 Frontend

- Listing form (`features/marketplace/pages/listing-form-page/*`): `sellerId` and the new
  optional `contactEmail` are prefilled from the connected portal account
  (`HubAuthService.activeEmail()`), `contactEmail` is editable, validated client-side
  (`Validators.email`, max 180) and patched from `listing.contactEmail` when editing.
  `sellerId` falls back to `seller-demo` when no portal account is connected.
- Listing details: shows `contactEmail` in the seller card when present.
- Dispatch request form (`features/dispatch/components/dispatch-request-form/*`): optional
  `contactEmail` prefilled from the connected account, validated and sent in the request body.

---

## 3. WebSocket chat (buyer <-> seller)

### 3.1 Data model (`V2__add_listing_contact_email_and_chat.sql`)

- `conversation`: `id`, `listing_id`, `listing_title` (snapshot), `seller_id`, `buyer_id`,
  `last_message` (255 preview), `last_message_at`, `created_at`; unique `(listing_id, buyer_id)`.
- `chat_message`: `id`, `conversation_id` (FK, cascade delete), `sender_id`, `content`
  (max 1000), `sent_at`.

Identity in phase 1 is the portal account email (`admin@mecanico.tn`, `driver@mecanico.tn`,
`provider@mecanico.tn`, ...) supplied by the portal session from `user-service`; it is not yet
bound to the Keycloak JWT (see section 6).

### 3.2 REST API (`/api/v1/conversations`, through the gateway on 8084)

| Method | Path | Description | Notable statuses |
|---|---|---|---|
| `POST` | `/api/v1/conversations` | Create or reopen the conversation for `{ listingId, buyerId }` | `201` created or existing, `404` listing, `409` seller trying to contact their own listing |
| `GET` | `/api/v1/conversations?userId=...` | Conversations where the user is buyer or seller, most recent first | `200` |
| `GET` | `/api/v1/conversations/{id}` | Conversation details | `200`, `404` |
| `GET` | `/api/v1/conversations/{id}/messages?page=&size=` | Paginated history, sorted by `sentAt` ascending | `200`, `404` |
| `POST` | `/api/v1/conversations/{id}/messages` | REST fallback to send `{ senderId, content }`; persists then broadcasts on the WebSocket | `201`, `400` validation, `403` sender is not a participant, `404` |

Messages sent through REST are also broadcast to WebSocket subscribers after the transaction
commits (`ConversationService.broadcastAfterCommit`), so a REST send is never delivered if the
transaction rolls back.

### 3.3 Raw WebSocket (`/ws/chat`)

- No STOMP/SockJS and no extra npm dependency: one native `WebSocket` per open conversation,
  JSON text frames.
- Direct URL: `ws://localhost:8085/ws/chat?conversationId=<id>&userId=<urlencoded email>`.
- Through the gateway: `ws://localhost:8084/ws/chat?...` (`marketplace-chat-websocket` route,
  `uri: lb:ws://marketplace-service`).
- Allowed origins reuse `app.cors.allowed-origins` (`http://localhost:4202`, ...).
- Handshake (`ChatWebSocketHandler.afterConnectionEstablished`): `conversationId` and `userId`
  are required, `conversationId` must be numeric and `userId` must be a participant of the
  conversation. Otherwise the socket is closed with `1008 POLICY_VIOLATION` and a reason.
- Inbound frame:

```json
{ "conversationId": 1, "senderId": "driver@mecanico.tn", "content": "Bonjour, la pièce est-elle disponible ?" }
```

- Server validation: malformed JSON, `conversationId` different from the subscribed one,
  `senderId` different from the connected user, blank content or content longer than 1000
  characters are rejected with `{ "type": "error", "message": "..." }` (the socket stays open).
- Persisted message broadcast (to every subscriber of the conversation, including the sender):

```json
{ "id": 12, "conversationId": 1, "senderId": "driver@mecanico.tn", "content": "Bonjour...", "sentAt": "2026-12-29T10:15:30Z" }
```

- `ChatBroadcaster` keeps the open sessions per conversation and drops closed / broken ones.

### 3.4 Frontend (`marketplace-portal`)

| File | Role |
|---|---|
| `core/models/chat.model.ts` | `Conversation`, `ChatMessage`, `ChatMessagePage`, socket frames. |
| `core/services/chat.service.ts` | REST calls via `HttpClient`; `ChatSocket` wrapper around native `WebSocket` (signals `status`, `messages$`, `errors$`, `send`, `close`); `connect()` builds `ws(s)://<environment.apiBaseUrl>/ws/chat?...`. |
| `features/messages/messages-page.component.{ts,html,css}` | `/messages` page: conversation list for the connected account, history, live socket, composer. |
| `app.routes.ts` | Lazy route `/messages`. |
| `app.html` | "Messages" link in the main nav and "Mes messages" in the profile dropdown. |
| `features/marketplace/pages/listing-details-page/*` | "Contacter le vendeur" button: `POST /api/v1/conversations` then navigates to `/messages?conversation=<id>`. Hidden on your own listing; asks to connect when no account is active. |

Behaviour of the `/messages` page:

- An Angular `effect` watches `HubAuthService.activeEmail()`: switching account in the profile
  modal reloads the conversation list for the new account and closes the previous socket.
- Opening a conversation loads the REST history, then opens the WebSocket.
- Sending uses the WebSocket when it is `open`; the message is appended when the broadcast frame
  comes back. While the socket is still connecting or unavailable, the page falls back to
  `POST /api/v1/conversations/{id}/messages` and appends the REST response. This keeps the
  feature usable if the gateway WebSocket route is not reachable.
- Incoming frames update the message list and the conversation preview (`lastMessage`,
  `lastMessageAt`) live.
- UI is French and reuses the portal design tokens (`.card`, `.btn`, CSS variables).

---

## 4. Demo walkthrough

Prerequisites: the stack from `docker-compose.yml` (or local services + Mailpit), portal on
<http://localhost:4202>. With Docker, Mailpit inbox is <http://localhost:8025>. Without Docker,
run Mailpit alone:

```bash
docker run --rm -p 1025:1025 -p 8025:8025 axllent/mailpit:v1.35
```

### 4.1 Maps

1. Open `/dispatch`, submit a request; when providers are listed, click one in the list or on
   the map.
2. The map draws the OSRM road polyline for the preview and the confirmation bar shows
   "Itinéraire routier OSRM affiché sur la carte" (or the `DIRECT` fallback message).
3. Confirm the assignment: the tracking page opens, the provider marker moves along the stored
   polyline via the SSE stream, and the remaining road part is highlighted in orange.
4. If the machine has no internet access to OSRM, the same flow still works with a
   `DIRECT` straight line and the fallback note.

### 4.2 Emails

1. Connect a portal account (profile menu -> "Connexion / Changer de compte"), e.g.
   `admin@mecanico.tn` / `Password123!`.
2. Publish a listing (or edit / delete one): the form prefilled `contactEmail` with the
   account email. Open Mailpit: `[Mecanico] Annonce publiee #...` / `modifiee` / `supprimee`.
3. On `/dispatch`, submit a request with the prefilled `contactEmail`: Mailpit receives
   `[Mecanico] Demande de depannage #... confirmee`.
4. Clear the email field and repeat: no email is sent (the API still succeeds).

### 4.3 Chat

1. Connect as a seller (e.g. `admin@mecanico.tn`), publish a listing: `sellerId` defaults to
   the account email, so this account is the seller of that listing.
2. Switch to another account (e.g. `driver@mecanico.tn`), open that listing and click
   "Contacter le vendeur": the portal creates/reopens the conversation and navigates to
   `/messages?conversation=<id>`.
3. Send a message; it is persisted and broadcast. Open a second browser / private window with
   the seller account on `/messages`, select the conversation and reply: both sides update live
   with the "Temps réel connecté" pill.
4. Check `GET /api/v1/conversations?userId=driver@mecanico.tn` through the gateway to see the
   same data via REST.

> Listings created earlier with the default `seller-demo` seller id are not linked to a portal
> account: to demo a full buyer/seller exchange, create the listing while connected as the
> seller account first.

---

## 5. Automated tests and build checks

| Service / app | Command | Result |
|---|---|---|
| marketplace-service | `mvn -B test` | 35 tests, 0 failure (`MarketplaceIntegrationTest`, `SecurityIntegrationTest`, `ConversationServiceTest`, `ChatWebSocketHandlerTest`, `EmailServiceTest`, `ListingServiceTest`, `OrderServiceTest`, `KeycloakClientRolesConverterTest`) |
| dispatch-service | `mvn -B test` | 26 tests, 0 failure (`DispatchIntegrationTest`, `SecurityIntegrationTest`, `RoutingServiceTest`, `TrackingServiceTest`, `EmailServiceTest`, `ServiceRequestServiceTest`, `ProviderServiceTest`, `KeycloakClientRolesConverterTest`) |
| marketplace-portal | `npm ci` then `npm run build` | Build succeeds; lazy chunk `messages-page-component` is generated. Only the pre-existing CSS budget warnings remain (`home-page` and `garage-page`); `dispatch-page` stays under the 8 kB warning threshold. |

Test specifics worth mentioning:

- `RoutingServiceTest` starts a local `com.sun.net.httpserver.HttpServer` to cover OSRM success
  (including coordinate order conversion), server failure fallback to `DIRECT`, and `NoRoute`.
- `TrackingServiceTest` verifies the interpolated position lies on the route geometry and that
  the ETA follows `initialEtaMinutes`.
- `ChatWebSocketHandlerTest` covers handshake rejection (policy violation), malformed JSON,
  identity mismatch, blank / too long content and a successful persisted broadcast.
- `MarketplaceIntegrationTest` covers `contactEmail` validation and the full conversation flow
  including `403` non-participant, `409` self-chat and `404` unknown resources.
- `docker-compose.yml`, the service `application.yml` files and
  `docker/keycloak/mecanico-realm.json` parse as valid YAML / JSON. The Docker stack itself was
  not started during this work because Docker CLI is not available in the work environment.

---

## 6. Honest limitations & security phase 2

What is deliberately left for later (and why):

- **Phase-2 access control** (option C) is still pending: `SecurityConfig` keeps
  `anyRequest().permitAll()` and `@PreAuthorize` rules will be enabled only when requested.
  Keycloak is already configured as resource server for both services (see
  `docker-keycloak.md`).
- **Chat identity is client-provided in phase 1**: `userId` / `senderId` come from the portal
  session (user-service email), not from a verified Keycloak token. The WebSocket handshake
  checks participation against the database, but it cannot prove who is behind the email.
  Phase 2 should read the principal from the JWT, ignore client-provided identity, and
  protect the REST + WebSocket endpoints with roles.
- **Chat scope is intentionally small**: no STOMP/SockJS, no read receipts, no unread badge, no
  attachments, no typing indicator, no push notification when offline; history pagination exists
  server-side but the portal loads the latest 200 messages.
- **Email**: plain-text French emails, sent synchronously on the request thread, best-effort.
  No HTML template, no retry queue, no emails on dispatch status changes, no unsubscribe.
- **Routing**: depends on public OSRM demo servers and on `tile.openstreetmap.org` tiles; no
  caching, no real traffic, no SLA. The straight-line fallback is intentional.
- **Dispatch `customerId`** is still the demo value `demo-customer` in the portal; only
  `contactEmail` is taken from the connected account for now.
- **Reference SQL files**: `Database/03_mecanico_marketplace_db.sql` and
  `Database/04_mecanico_dispatch_db.sql` only create the databases (as before); the schema is
  owned by Flyway (`V1` + `V2` for marketplace, `V1` + `V2` + `V3` for dispatch) and is applied
  automatically at service startup.

---

## 7. Files added / changed

### marketplace-service

- Added: `dto/ConversationCreateRequest.java`, `dto/ConversationResponse.java`,
  `dto/ChatMessageRequest.java`, `dto/ChatMessageResponse.java`,
  `dto/ChatWebSocketMessage.java`, `entity/Conversation.java`, `entity/ChatMessage.java`,
  `repository/ConversationRepository.java`, `repository/ChatMessageRepository.java`,
  `service/ConversationService.java`, `service/EmailService.java`,
  `service/ListingEmailNotifier.java`, `controller/ConversationController.java`,
  `websocket/ChatBroadcaster.java`, `websocket/ChatWebSocketHandler.java`,
  `config/WebSocketConfig.java`, `exception/ForbiddenException.java`,
  `db/migration/V2__add_listing_contact_email_and_chat.sql`, plus tests
  (`EmailServiceTest`, `ConversationServiceTest`, `ChatWebSocketHandlerTest`).
- Changed: `pom.xml` (`spring-boot-starter-mail`, `spring-boot-starter-websocket`),
  `application.yml`, `application-test.yml`, `.env.example`, `config/CorsConfig.java`,
  `entity/Listing.java`, `dto/ListingRequest.java`, `dto/ListingResponse.java`,
  `service/ListingService.java`, `exception/GlobalExceptionHandler.java`,
  `MarketplaceIntegrationTest.java`, `ListingServiceTest.java`.

### dispatch-service

- Added: `dto/RoutePoint.java`, `dto/RouteResult.java`, `dto/RoutePreviewResponse.java`,
  `util/RouteCodec.java`, `service/RoutingService.java`, `service/EmailService.java`,
  `service/DispatchEmailNotifier.java`,
  `db/migration/V3__add_routing_geometry_and_contact_email.sql`, plus tests
  (`RoutingServiceTest`, `TrackingServiceTest`, `EmailServiceTest`).
- Changed: `pom.xml` (`spring-boot-starter-mail`), `application.yml`, `application-test.yml`,
  `.env.example`, `entity/Assignment.java`, `entity/ServiceRequest.java`,
  `dto/ServiceRequestCreateRequest.java`, `dto/ServiceRequestResponse.java`,
  `dto/AssignmentResponse.java`, `service/ServiceRequestService.java`,
  `service/ProviderService.java`, `controller/ProviderController.java`,
  `service/TrackingService.java`, `DispatchIntegrationTest.java`,
  `ServiceRequestServiceTest.java`, `ProviderServiceTest.java`.

### api-gateway, Docker, Frontend, Docs

- `Backend/api-gateway/src/main/resources/application.yml`: marketplace path predicate adds
  `/api/v1/conversations/**`; new `marketplace-chat-websocket` route
  (`lb:ws://marketplace-service`, `Path=/ws/chat,/ws/chat/**`).
- `docker-compose.yml`: `mailpit` service, mail env vars for both services,
  `DISPATCH_ROUTING_OSRM_URLS` for dispatch, `depends_on: mailpit`.
- Frontend `marketplace-portal`: new `core/models/chat.model.ts`,
  `core/services/chat.service.ts`, `features/messages/*`; changed `app.routes.ts`,
  `app.html`, `core/models/listing.model.ts`, `features/marketplace/pages/listing-form-page/*`,
  `features/marketplace/pages/listing-details-page/*`, `features/dispatch/models/dispatch.models.ts`,
  `features/dispatch/services/dispatch.service.ts`,
  `features/dispatch/components/dispatch-request-form/*`,
  `features/dispatch/components/dispatch-map/dispatch-map.component.ts`,
  `features/dispatch/pages/dispatch-page/*`.
- `Documentation/advanced-features.md` (this file), `README.md` (French section),
  `Documentation/docker-keycloak.md` (Mailpit + new migrations note).
