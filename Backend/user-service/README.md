# Users Service — Backend

Service Spring Boot du microservice **Users** de Mecanico : authentification JWT, profils,
adresses, rôles, statuts et administration des comptes.

- **Port** : 8083 (8081 occupé par WAMP/Apache)
- **Base** : MySQL `mecanico_users_db`
- **Package** : `com.mecanico.users`
- **Java** : 21+ · **Spring Boot** : 3.5.7
- **Artefact** : `target/user-service-0.0.1-SNAPSHOT.jar`

## Prérequis

- JDK 21+ (`JAVA_HOME`)
- Maven 3.9+
- MySQL 8+ avec `mecanico_users_db` importée

## Configuration

`src/main/resources/application.yml`

| Variable | Défaut | Description |
|---|---|---|
| `DB_USER` | `mecanico` | Utilisateur MySQL |
| `DB_PASSWORD` | `mecanico` | Mot de passe MySQL |
| `JWT_SECRET` | secret de dev partagé | **Identique au service Passport** |
| `JWT_ACCESS_MINUTES` | `120` | Durée access token |
| `JWT_REFRESH_DAYS` | `7` | Durée refresh token |
| `CORS_ORIGINS` | `http://localhost:4200,4201` | Portails autorisés |
| `SEED_DEMO_DATA` | `true` | Comptes de démonstration |

## Lancement

```bash
mvn clean package
java -jar target/user-service-0.0.1-SNAPSHOT.jar
```

Vérifications :

- Santé : http://localhost:8083/actuator/health
- Swagger : http://localhost:8083/swagger-ui.html
- OpenAPI : http://localhost:8083/v3/api-docs

## Sécurité

- BCrypt pour les mots de passe.
- JWT HS256 auto-émis (le service fait office de fournisseur d'identité en attendant Keycloak).
- Refresh tokens opaques en base, rotation et révocation.
- `POST /api/auth/**`, `/api/internal/**`, `/actuator/health` et Swagger sont publics.
- `/api/admin/**` exige `ROLE_ADMIN`.
- Un utilisateur ne peut pas modifier son propre rôle/statut ni se supprimer.
- Le dernier administrateur est protégé.
- Suppression logique : `DISABLED` + révocation des refresh tokens.

## Endpoints

| Groupe | Endpoints |
|---|---|
| Auth | `POST /api/auth/register`, `/login`, `/refresh`, `/logout` |
| Profil | `GET/PUT /api/users/me`, `PUT /api/users/me/password` |
| Adresses | `GET/POST /api/users/me/addresses`, `PUT/DELETE /api/users/me/addresses/{id}`, `PATCH .../default` |
| Admin | `GET/POST /api/admin/users`, `GET /api/admin/users/stats`, `GET/PUT/DELETE /api/admin/users/{id}`, `PATCH .../role`, `PATCH .../status` |
| Interne | `GET /api/internal/users/{id}`, `GET /api/internal/users/{id}/exists` |

Contrat complet : [`../../Documentation/architecture.md`](../../Documentation/architecture.md).

## Structure des packages

```
com.mecanico.users
├── config        # sécurité, OpenAPI, seeder
├── controller    # AuthController, UserController, AdminUserController, InternalUserController
├── dto           # AuthDtos, UserDtos, AdminDtos
├── entity        # User, RefreshToken, UserAddress, enums
├── exception     # ApiException + handler global
├── repository    # Spring Data JPA
├── security      # JwtService, filtre, CurrentUser
└── service       # AuthService, UserService, TokenService, seeder
```

## Comptes de démonstration

Mot de passe : `Password123!`

| Email | Rôle | Statut |
|---|---|---|
| `admin@mecanico.tn` | ADMIN | ACTIVE |
| `fleet@mecanico.tn` | FLEET_MANAGER | ACTIVE |
| `driver@mecanico.tn` | DRIVER | ACTIVE |
| `driver2@mecanico.tn` | DRIVER | ACTIVE |
| `provider@mecanico.tn` | PROVIDER | ACTIVE |
| `pending@mecanico.tn` | DRIVER | PENDING |

## Build

```bash
mvn clean package
```

Le JAR est produit dans `target/`.
