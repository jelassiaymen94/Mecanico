# Review & Rating Service

Service Spring Boot du microservice **MS5 Review & Rating** de Mecanico. Il gère les avis laissés
après une demande terminée, la note moyenne des prestataires, leurs réponses et la modération.

- **Port** : 8085
- **Base** : MongoDB `mecanico_review_db`
- **Package** : `com.mecanico.review`
- **Java** : 21+ · **Spring Boot** : 3.5.16
- **Artefact** : `target/review-service-0.0.1-SNAPSHOT.jar`

## Prérequis

- JDK 21+ (`JAVA_HOME` configuré)
- MongoDB 7 (ou `docker compose up -d mongodb`)
- Un JWT valide signé avec le `JWT_SECRET` partagé (Users service / MS1)

## Configuration

| Variable | Défaut | Description |
|---|---|---|
| `MONGODB_URI` | `mongodb://localhost:27017/mecanico_review_db` | Connexion MongoDB |
| `JWT_SECRET` | secret de dev partagé | **Doit être identique au Users service** |
| `CORS_ORIGINS` | ports 4200/4201 | Origines autorisées |
| `REVIEW_AUTO_PUBLISH` | `true` | Publication immédiate des nouveaux avis |
| `EVENTS_ENABLED` | `false` | Active RabbitMQ (`request.completed`, `review.*`) |
| `INTEGRATIONS_ENABLED` | `false` | Active les clients Feign Users / Provider |
| `SEED_DEMO_DATA` | `true` | Jeu de démonstration si les collections sont vides |
| `EUREKA_ENABLED` | `true` | Enregistrement auprès d'Eureka |

## Lancement

```bash
mvn clean package
java -jar target/review-service-0.0.1-SNAPSHOT.jar
```

Ou en développement :

```bash
mvn spring-boot:run
```

Vérifications :

- Santé : http://localhost:8085/actuator/health
- Swagger UI : http://localhost:8085/swagger-ui.html
- OpenAPI JSON : http://localhost:8085/v3/api-docs

## API principale

| Groupe | Endpoints |
|---|---|
| Avis | `POST /api/reviews`, `GET /api/reviews/{id}`, `GET /api/reviews/me`, `GET /api/reviews/eligible` |
| Prestataire | `GET /api/reviews/provider/{id}`, `/rating`, `/provider/me`, `/provider/me/rating` |
| Client | `GET /api/reviews/customer/{id}` |
| Cycle de vie | `PUT /api/reviews/{id}`, `PUT /{id}/flag`, `PUT /{id}/status`, `DELETE /{id}` |
| Modération | `GET /api/reviews?status=`, `GET /api/reviews/stats` (ADMIN) |
| Réponses | `POST /api/reviews/{id}/reply`, `PUT /api/reviews/{id}/reply` (PROVIDER) |
| Intégration | `POST /api/internal/requests/completed` (ADMIN, simulation MS2) |

Le contrat détaillé, le cycle de vie et les événements sont dans
[`../../Documentation/architecture-ms5.md`](../../Documentation/architecture-ms5.md).

## Structure des packages

```
com.mecanico.review
├── client        # clients Feign + couche Resilience4j
├── config        # sécurité, RabbitMQ, Feign, seeder
├── controller    # endpoints REST (public + interne)
├── domain        # documents Mongo + enums
├── dto           # requêtes/réponses typées et PageResponse
├── event         # contrats, listener et publisher RabbitMQ
├── exception     # ApiError + gestion globale
├── repository    # Spring Data MongoDB
├── security      # filtre JWT, utilisateur courant, handlers 401/403
└── service       # règles métier, éligibilité et notation
```

## Règles métier implémentées

- **Un avis par demande terminée** : index unique sur `reviews.requestId` + registre
  `completed_requests`.
- **Éligibilité** : la demande doit être terminée et appartenir au client authentifié.
- **Publication automatique** (`PUBLISHED`) puis modération admin possible.
- **Cycle de vie strict** : toute transition non autorisée renvoie `409 Conflict`.
- **Note moyenne** recalculée sur les avis `PUBLISHED` (jamais stockée).
- **Une réponse par avis**, réservée au prestataire propriétaire.
- **Retrait logique** (`REMOVED`), jamais de suppression physique.

## Tests

```bash
mvn clean verify
```

Le test d'intégration utilise Testcontainers (MongoDB) et est ignoré automatiquement lorsque
Docker n'est pas disponible.
