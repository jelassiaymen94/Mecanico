# Architecture — Users Service

> Mecanico · Module AWD · 2026-2027

## 1. Rôle du service

Le service Users centralise **identités, authentification, profils, adresses et administration**
pour l'ensemble de la plateforme Mecanico. Il émet les JWT utilisés par les autres microservices
(aujourd'hui le service Vehicle Passport) et expose un annuaire minimal en lecture pour les
intégrations internes.

```mermaid
flowchart LR
    UP[Users portal :4200] -->|REST + JWT| US[Users service :8083]
    VP[Vehicle Passport portal :4201] -->|POST /api/auth/login| US
    VP -->|REST + JWT| MS1[Vehicle Passport :8082]
    MS1 -.->|validation locale du JWT| MS1
    US --> DB[(mecanico_users_db)]
```

## 2. Authentification

### Cycle de vie

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Users service
    participant DB as MySQL

    C->>S: POST /api/auth/login {email, password}
    S->>DB: lecture app_user + BCrypt.matches
    S-->>C: accessToken (2 h) + refreshToken (7 j) + user
    C->>S: POST /api/auth/refresh {refreshToken}
    S->>DB: vérifie non expiré / non révoqué
    S->>DB: révoque l'ancien, crée un nouveau refresh token
    S-->>C: nouveau couple de tokens
    C->>S: POST /api/auth/logout {refreshToken}
    S->>DB: revoked = true
```

- **Access token** : JWT HS256 signé avec `JWT_SECRET`, claims `sub`/`uid`, `email`, `role`, `name`.
- **Refresh token** : chaîne opaque stockée en base (`refresh_token`), avec expiration, user-agent
  et adresse IP. Rotation à chaque refresh.
- **BCrypt** pour les mots de passe.
- Les deux portails stockent la session dans `localStorage` :
  - Users : `mecanico.users.session`
  - Vehicle Passport : `mecanico.passport.session`

### Statuts de compte

| Statut | Connexion |
|---|---|
| `ACTIVE` | Autorisée |
| `PENDING` | Refusée : *« Your account is pending activation »* |
| `SUSPENDED` | Refusée : compte suspendu |
| `DISABLED` | Refusée : compte désactivé |

Tout passage à un statut autre que `ACTIVE` révoque les refresh tokens existants.

## 3. Modèle de données

| Table | Champs principaux |
|---|---|
| `app_user` | `id`, `email` (unique), `password_hash`, `first_name`, `last_name`, `phone`, `role`, `status`, `avatar_url`, `company_name`, `bio`, `date_of_birth`, `email_verified`, `last_login_at`, `created_at`, `updated_at` |
| `refresh_token` | `id`, `user_id`, `token` (unique), `expires_at`, `revoked`, `user_agent`, `ip_address`, `created_at` |
| `user_address` | `id`, `user_id`, `label`, `full_name`, `phone`, `street`, `city`, `governorate`, `postal_code`, `country`, `latitude`, `longitude`, `default_address`, timestamps |

Enums :

- `UserRole` : `DRIVER`, `PROVIDER`, `FLEET_MANAGER`, `ADMIN`
- `UserStatus` : `PENDING`, `ACTIVE`, `SUSPENDED`, `DISABLED`
- `AddressLabel` : `HOME`, `WORK`, `OTHER` (valeurs exposées par l'API)

Relations : `User 1 — 0..* RefreshToken`, `User 1 — 0..* UserAddress`.

## 4. Règles d'accès

| Route | Accès |
|---|---|
| `POST /api/auth/register`, `/login`, `/refresh`, `/logout` | Public |
| `/api/internal/**` | Public HTTP — à restreindre au réseau interne via gateway/firewall |
| `/api/users/me/**` | Utilisateur authentifié |
| `/api/admin/**` | `ROLE_ADMIN` |

Règles de gestion :

- Un utilisateur ne peut pas changer son propre rôle ni son propre statut.
- Un utilisateur ne peut pas supprimer son propre compte.
- Le dernier compte `ADMIN` ne peut pas être supprimé.
- La suppression est **logique** : `status = DISABLED`, refresh tokens révoqués.
- Une seule adresse par défaut par utilisateur ; la marquer décoche les autres.
- L'inscription crée un compte `ACTIVE` avec le rôle `DRIVER`.

## 5. API détaillée

### Authentification

| Méthode | Chemin | Corps / réponse |
|---|---|---|
| POST | `/api/auth/register` | `firstName`, `lastName`, `email`, `password`, `phone?`, `companyName?`, `bio?`, `dateOfBirth?` → `AuthResponse` |
| POST | `/api/auth/login` | `email`, `password` → `AuthResponse` |
| POST | `/api/auth/refresh` | `refreshToken` → `AuthResponse` |
| POST | `/api/auth/logout` | `refreshToken` → `204` |

`AuthResponse` : `accessToken`, `refreshToken`, `expiresIn`, `user`.

### Profil

| Méthode | Chemin | Description |
|---|---|---|
| GET | `/api/users/me` | Profil courant |
| PUT | `/api/users/me` | Mise à jour du profil (nom, téléphone, avatar, entreprise, bio, date de naissance) |
| PUT | `/api/users/me/password` | Ancien + nouveau mot de passe |
| GET | `/api/users/me/addresses` | Liste des adresses |
| POST | `/api/users/me/addresses` | Création |
| PUT | `/api/users/me/addresses/{id}` | Mise à jour |
| DELETE | `/api/users/me/addresses/{id}` | Suppression |
| PATCH | `/api/users/me/addresses/{id}/default` | Définir par défaut |

### Administration

| Méthode | Chemin | Description |
|---|---|---|
| GET | `/api/admin/users?search=&role=&status=&page=&size=` | Liste paginée |
| GET | `/api/admin/users/stats` | Totaux par rôle et statut |
| GET | `/api/admin/users/{id}` | Détail |
| POST | `/api/admin/users` | Création d'un compte |
| PUT | `/api/admin/users/{id}` | Mise à jour complète |
| PATCH | `/api/admin/users/{id}/role` | Changement de rôle |
| PATCH | `/api/admin/users/{id}/status` | Changement de statut |
| DELETE | `/api/admin/users/{id}` | Désactivation logique |

### Interne

| Méthode | Chemin | Réponse |
|---|---|---|
| GET | `/api/internal/users/{id}` | Résumé public d'un utilisateur (id, nom, email, rôle, statut) |
| GET | `/api/internal/users/{id}/exists` | `{ "exists": true/false }` |

Documentation interactive : `http://localhost:8083/swagger-ui.html`.

## 6. Intégration avec le service Passport

1. Le portail Passport envoie les identifiants au Users service.
2. Il reçoit un JWT et l'envoie au service Passport (8082).
3. Le service Passport valide la signature avec le **même `JWT_SECRET`** et lit `uid` + `role`.
4. Les propriétaires de véhicules (`vehicle.owner_id`) référencent `app_user.id` ; le portail
   Passport résout les noms via `GET /api/internal/users/{id}` (`OwnerDirectory`).

Conséquences :

- Les deux services doivent être configurés avec le même secret.
- Changer un rôle côté Users prend effet au prochain jeton (ou après refresh) côté Passport.
- Une désactivation révoque les refresh tokens mais un access token encore valide reste accepté
  jusqu'à son expiration (2 h par défaut). Une gateway/Keycloak permettra une révocation immédiate.

## 7. Configuration

| Variable | Défaut | Description |
|---|---|---|
| `DB_USER` / `DB_PASSWORD` | `mecanico` / `mecanico` | MySQL |
| `JWT_SECRET` | secret de dev partagé | Signature HS256 |
| `JWT_ACCESS_MINUTES` | `120` | Durée access token |
| `JWT_REFRESH_DAYS` | `7` | Durée refresh token |
| `CORS_ORIGINS` | `http://localhost:4200,4201` | Portails autorisés |
| `SEED_DEMO_DATA` | `true` | Création des comptes de démonstration |

## 8. Scénarios vérifiés

- Inscription puis connexion immédiate.
- Connexion des six comptes de démonstration ; refus du compte `PENDING`.
- Refresh token, rotation, logout et rejet d'un refresh révoqué.
- Mise à jour du profil et changement de mot de passe (ancien mot de passe requis).
- CRUD adresses et bascule d'adresse par défaut.
- Administration : pagination, filtres, statistiques, création, édition, rôle, statut, désactivation.
- Accès admin refusé (403) aux comptes non-admin.
- Parcours Angular complet testé dans le navigateur (login, dashboard, profil, adresses, admin).
