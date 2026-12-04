# Architecture Mecanico — MS5 Review & Rating

> Module AWD — Architecture Web Distribuée — 2026-2027

## 1. Vue d'ensemble

Le service **Review & Rating** gère les avis laissés après une prestation terminée, la note
moyenne calculée des prestataires, les réponses des prestataires et la modération.

| Composant | Technologie | Port | Base de données |
|---|---|---|---|
| **Review service** | Spring Boot 3.5 / Java 21 | **8085** | `mecanico_review_db` (MongoDB) |
| **API Gateway** | Spring Cloud Gateway | 8084 | — |
| **Eureka** | Netflix Eureka | 8761 | — |
| **RabbitMQ** | RabbitMQ 3.13 | 5672 / 15672 | — |
| **Portail Angular** | Angular 21 | 4201 | — |

```mermaid
flowchart LR
    U[Client / Prestataire / Admin] --> P[Portail Angular :4201]
    P -->|REST /api/reviews JWT| G[API Gateway :8084]
    G --> MS5[Review service :8085]
    MS5 --> MDB[(mecanico_review_db)]

    MS2[MS2 Request] -.->|request.completed| MQ[(RabbitMQ)]
    MQ -.-> MS5
    MS5 -.->|review.created / review.updated| MQ
    MS5 -.->|Feign| MS4[MS4 Provider]
    MS5 -.->|Feign| US[Users service :8083]
```

Le service est **autonome par défaut** : les événements RabbitMQ et les appels Feign sont
désactivés (`EVENTS_ENABLED=false`, `INTEGRATIONS_ENABLED=false`). Il peut ainsi tourner et être
démontré avant la livraison de MS2/MS4.

## 2. Modèle de données MongoDB

Diagramme de classes : `Documentation/Diagrams/ms5-class-diagram.mmd`.
Miroir relationnel (livrable SQL) : `Database/03_mecanico_review_db.sql`.

| Collection | Rôle |
|---|---|
| `reviews` | Avis : demande, client, prestataire, note 1–5, commentaire, statut, modération |
| `review_replies` | Réponse publique du prestataire (une par avis) |
| `completed_requests` | Registre des demandes terminées : matérialise le droit d'évaluer |

Règles structurelles :

- `reviews.requestId` est **unique** : une demande terminée ne peut être évaluée qu'une fois.
- `review_replies.reviewId` est **unique** : un avis possède au plus une réponse.
- La note moyenne n'est jamais stockée : elle est recalculée à la lecture à partir des avis
  `PUBLISHED`, ce qui évite toute désynchronisation.

## 3. Cycle de vie d'un avis

```mermaid
stateDiagram-v2
    [*] --> PENDING: REVIEW_AUTO_PUBLISH=false
    [*] --> PUBLISHED: REVIEW_AUTO_PUBLISH=true (défaut)
    PENDING --> PUBLISHED
    PENDING --> REJECTED
    PUBLISHED --> FLAGGED
    PUBLISHED --> REMOVED
    FLAGGED --> PUBLISHED
    FLAGGED --> REMOVED
    REMOVED --> PUBLISHED
    REJECTED --> [*]
```

Toute transition non listée renvoie **409 Conflict**. `REJECTED` est terminal.
La publication est automatique par défaut ; l'administrateur conserve la main pour signaler,
retirer, rejeter ou restaurer un avis.

## 4. API (`http://localhost:8085`)

Toutes les routes sont préfixées par `/api/reviews` et exigent un JWT valide.

| Méthode | Chemin | Rôle | Description |
|---|---|---|---|
| POST | `/api/reviews` | Tous | Créer un avis sur une demande terminée éligible |
| GET | `/api/reviews/{id}` | Tous | Consulter un avis (les avis non publiés sont réservés à l'auteur/admin) |
| GET | `/api/reviews` | `ADMIN` | Lister tous les avis, filtre `?status=` |
| GET | `/api/reviews/me` | Tous | Mes avis (auteur) |
| GET | `/api/reviews/eligible` | Tous | Demandes terminées que je peux encore évaluer |
| GET | `/api/reviews/provider/{providerId}` | Tous | Avis publiés d'un prestataire (paginé) |
| GET | `/api/reviews/provider/{providerId}/rating` | Tous | Note moyenne + nombre d'avis publiés |
| GET | `/api/reviews/provider/me` | Prestataire | Mes avis reçus (paginé) |
| GET | `/api/reviews/provider/me/rating` | Prestataire | Ma note moyenne |
| GET | `/api/reviews/customer/{customerId}` | Auteur / `ADMIN` | Avis d'un client |
| PUT | `/api/reviews/{id}` | Auteur | Modifier note + commentaire (PENDING/PUBLISHED) |
| PUT | `/api/reviews/{id}/flag` | Non-auteur | Signaler un avis avec un motif |
| PUT | `/api/reviews/{id}/status` | `ADMIN` | Appliquer une transition de modération |
| DELETE | `/api/reviews/{id}` | Auteur / `ADMIN` | Retrait logique (`REMOVED`) |
| GET | `/api/reviews/stats` | `ADMIN` | Compteurs par statut + moyenne globale |
| POST | `/api/reviews/{id}/reply` | Prestataire | Répondre à un avis |
| PUT | `/api/reviews/{id}/reply` | Prestataire | Modifier sa réponse |
| POST | `/api/internal/requests/completed` | `ADMIN` | Simuler l'événement MS2 `request.completed` |

Pagination : `?page=0&size=10&sort=createdAt,desc`. Les listes renvoient un `PageResponse`
(`content`, `page`, `size`, `totalElements`, `totalPages`, `first`, `last`).

Documentation interactive : `http://localhost:8085/swagger-ui.html`.

## 5. Sécurité

- JWT **HS256** émis par le Users service, même secret `JWT_SECRET` que MS1/Users.
- Claims lus : `sub` (identifiant), `email`, `role`, `name`.
- Rôles acceptés : `DRIVER`/`CLIENT` (auteur), `PROVIDER` (réponse), `ADMIN` (modération).
- Le filtre JWT est identique à celui de MS1 : 401 sans jeton valide, 403 pour un rôle
  insuffisant, réponses au format `ApiError`.

## 6. Événements et intégrations

### Consommation

- Exchange : `mecanico.events` (topic, durable).
- Routing key : `request.completed`.
- File : `ms5.request-completed`, DLQ : `ms5.request-completed.dlq`.
- Payload : `{ "requestId": 42, "customerId": 3, "providerId": 7, "completedAt": "..." }`.
- Traitement **idempotent** : un doublon est ignoré grâce à l'index unique sur `requestId`.

### Publication

- `review.created` à la création, `review.updated` à chaque modification/modération.
- Payload : identifiant de l'avis, demande, client, prestataire, note, statut, horodatage.
- Un broker indisponible ne fait jamais échouer la requête HTTP (échec journalisé).

### Feign

- `UserClient` → Users service (`/api/internal/users/{id}`).
- `ProviderClient` → MS4 (`/api/providers/{id}`, `/api/providers?userId=`).
- Protégés par Resilience4j (`users`, `providers`), avec repli silencieux : sans MS4,
  l'identifiant prestataire est supposé égal à l'identifiant utilisateur (mode démo).

## 7. Pages Angular

| Route | Page | Accès |
|---|---|---|
| `/reviews/mine` | Mes avis (édition, retrait) | Tous |
| `/reviews/new` | Formulaire d'avis (demandes éligibles + étoiles) | Tous |
| `/reviews/provider/:providerId` | Vitrine d'un prestataire (note + avis + signalement) | Tous |
| `/reviews/inbox` | Boîte de réception prestataire (réponses) | `PROVIDER` |
| `/reviews/moderation` | Modération (KPIs, filtres, transitions) | `ADMIN` |

Les appels passent par l'API Gateway (`environment.reviewsApiBaseUrl`), qui route
`/api/reviews/**` vers `lb://mecanico-review-service`.

## 8. Configuration et exécution

| Variable | Défaut | Rôle |
|---|---|---|
| `SERVER_PORT` | `8085` | Port HTTP |
| `MONGODB_URI` | `mongodb://localhost:27017/mecanico_review_db` | Base Mongo |
| `JWT_SECRET` | secret de dev partagé | Vérification des jetons |
| `REVIEW_AUTO_PUBLISH` | `true` | Publication immédiate |
| `EVENTS_ENABLED` | `false` | Active RabbitMQ (listener + publisher) |
| `INTEGRATIONS_ENABLED` | `false` | Active les clients Feign |
| `SEED_DEMO_DATA` | `true` | Jeu de démonstration au démarrage |
| `EUREKA_ENABLED` | `true` | Enregistrement Eureka |
| `CORS_ORIGINS` | ports 4200/4201 | Origines autorisées |

```bash
# Local (MongoDB sur 27017)
cd Backend/review-service
./mvnw spring-boot:run

# Docker : infrastructure + MS5
docker compose --profile ms5 up -d --build

# Toute la plateforme
docker compose --profile all up -d --build
```

Le seeder crée 6 demandes terminées, 12 avis (publiés, signalé, retiré, en attente, rejeté)
et 3 réponses. Il ne s'exécute que si les collections sont vides et si `SEED_DEMO_DATA=true`.

## 9. Tests

- `ReviewStatusTest` — toutes les transitions autorisées/interdites.
- `EntitlementServiceTest` — idempotence, éligibilité, propriété, doublon.
- `RatingServiceTest` — moyenne arrondie, prestataire sans avis.
- `ReviewServiceTest` — création, édition, signalement, modération, retrait, réponses.
- `ReviewFlowIntegrationTest` — parcours complet sur MongoDB via Testcontainers
  (ignoré automatiquement si Docker n'est pas disponible).
- `ForumStatusTest` — transitions des statuts de sujet et de réponse.
- `ForumServiceTest` — permissions auteur/ADMIN, verrouillage, masquage, suppression logique
  et compteur de réponses.

```bash
cd Backend/review-service
./mvnw clean verify
```

Le scénario de validation visuelle (cinq pages, cycle de vie complet, modération et
vérifications Swagger) est décrit dans
[`Documentation/testing-ms5.md`](testing-ms5.md).

## 10. Extension forum général

MS5 héberge également un **forum général** pour les échanges communautaires qui ne relèvent
pas d'un avis : questions d'entretien, diagnostics, retours d'atelier et bons plans.

- Package isolé : `com.mecanico.review.forum`.
- Collections préfixées : `forum_categories`, `forum_threads`, `forum_posts`.
- Routes : `/api/forum/**` (authentifiées) et `/api/forum/admin/**` (ADMIN).
- Interface Angular : `/forum`, `/forum/new`, `/forum/:id`, `/forum/moderation`.
- Modération : verrouiller, rouvrir, masquer, restaurer, supprimer logiquement.
- Données de démonstration : 4 catégories, 5 sujets, 15 réponses.

Le forum réutilise le JWT, la gateway et la base MongoDB de MS5. Il reste dans un package
distinct pour permettre une extraction future vers un service dédié.

Documentation complète :
[`Documentation/architecture-forum.md`](architecture-forum.md). Guide de test :
[`Documentation/testing-forum.md`](testing-forum.md). Support de présentation :
[`Documentation/presentation-forum.md`](presentation-forum.md).
