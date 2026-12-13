# Mecanico — Plateforme véhicule, marketplace et avis/forum

Plateforme distribuée Mecanico : passeport numérique du véhicule (**MS1**), marketplace et
dépannage (**MS3**), avis/notation et forum communautaire (**MS5**), derrière une API Gateway
et un registre Eureka, avec un portail Angular unique.

> Module AWD — Architecture Web Distribuée — 2026-2027

Le service **Users** (authentification, profils, rôles, adresses, administration) vit dans le
dépôt voisin `../Mecanico-Users`.

## Sommaire

- [Architecture](#architecture)
- [Fonctionnalités](#fonctionnalités)
- [MS5 — Avis et forum](#ms5--avis-et-forum)
- [Stack technique](#stack-technique)
- [Structure du dépôt](#structure-du-dépôt)
- [Bases de données](#bases-de-données)
- [Lancement](#lancement)
- [Comptes de démonstration](#comptes-de-démonstration)
- [Règles métier](#règles-métier)
- [Documentation](#documentation)

## Architecture

```mermaid
flowchart LR
    A[Portail Angular<br/>Vehicle Passport :4201] -->|/api/auth| U[Users service :8083]
    A -->|/api/** + JWT| G[API Gateway :8084]
    G --> P[Passport service :8082]
    G --> R[Review service :8085]
    A -->|REST + JWT| M[Marketplace service :8081]
    B[Portail Angular<br/>Users :4200] --> U
    U --> UDB[(mecanico_users_db)]
    P --> VDB[(mecanico_vehicle_passport_db)]
    R --> MDB[(mecanico_review_db)]
    E[Eureka :8761] -.-> G
    E -.-> P
    E -.-> R
```

- Le portail unique s'authentifie auprès du **Users service** (8083) et réutilise le même JWT
  pour appeler les services métier.
- Les services partagent le même secret HMAC (`JWT_SECRET`) ; chaque service valide les jetons
  sans appeler le Users service à chaque requête.
- L'**API Gateway** (8084) et **Eureka** (8761) sont déployés par Docker Compose. La gateway
  route `/api/reviews/**` et `/api/forum/**` vers MS5 ; Marketplace est encore appelé
  directement sur 8081.
- MS5 stocke ses avis et son forum dans MongoDB (`mecanico_review_db`).

## Fonctionnalités

- **Passeport véhicule** : identité, VIN, plaque, marque/modèle du catalogue, caractéristiques
  techniques, propriétaire, photo, notes, statut.
- **Carnet d'entretien** : services, réparations, inspections, pièces changées, coûts
  main-d'œuvre/pièces, prochaines échéances.
- **Documents administratifs** : assurance, visite technique, vignette, carte grise, avec
  alertes à J-30 et J-7.
- **Rappels de service** : vidange, rotation des pneus, freins, batterie, visite technique,
  assurance, rappels personnalisés ; statuts `PENDING`, `DUE`, `OVERDUE`, `COMPLETED`, `DISMISSED`.
- **Score de santé 0–100** expliqué par des facteurs (âge, kilométrage, entretien, documents,
  rappels) — règles déterministes, sans IA.
- **Tableau de bord** adapté au rôle : KPIs, véhicules, alertes, dépenses d'entretien.
- **Notifications in-app** : journal généré par le scan quotidien ou par l'administrateur.
- **Catalogue marques/modèles** : 20 marques et leurs modèles, cascade marque → modèle dans le
  formulaire véhicule.
- **Contrôle d'accès** : un conducteur ne voit que ses véhicules ; gestionnaire de flotte et
  administrateur voient tout le parc.
- **Avis & notation (MS5)** : avis après prestation, note moyenne prestataire, réponses
  prestataire, signalements et modération ADMIN.
- **Forum communautaire (MS5)** : catégories, sujets, réponses, édition de son propre contenu,
  verrouillage, masquage/restauration et suppression logique.

## MS5 — Avis et forum

MS5 est un service Spring Boot autonome sur le port **8085**, enregistré dans Eureka et routé
par la gateway sous `/api/reviews/**` et `/api/forum/**`. Il utilise MongoDB
(`mecanico_review_db`) et publie/consomme des événements RabbitMQ lorsque les intégrations sont
activées.

### Forum général

| Route | Page | Accès |
|---|---|---|
| `/forum` | Liste des sujets, filtres par catégorie, pagination | Authentifié |
| `/forum/new` | Création d'un sujet | Authentifié |
| `/forum/:id` | Détail, réponses, édition, modération | Authentifié |
| `/forum/moderation` | File de modération des sujets | `ADMIN` |

- Collections : `forum_categories`, `forum_threads`, `forum_posts`.
- Statuts des sujets : `OPEN`, `LOCKED`, `HIDDEN`, `DELETED`.
- Statuts des réponses : `VISIBLE`, `HIDDEN`, `DELETED`.
- Un auteur gère son propre contenu ; un ADMIN peut verrouiller, masquer, restaurer et
  supprimer logiquement.
- Le contenu masqué ou supprimé renvoie `404` aux non-admins.
- Jeu de démonstration : 4 catégories, 5 sujets et 15 réponses.

Documentation : [`Documentation/architecture-forum.md`](Documentation/architecture-forum.md)
et [`Documentation/testing-forum.md`](Documentation/testing-forum.md).

## Stack technique

| Couche | Technologie |
|---|---|
| Backend | Java 21, Spring Boot 3.5, Spring Security, Spring Data JPA, Spring Data MongoDB, Bean Validation |
| JWT | JJWT 0.12 (HS256), filtre d'authentification partagé entre les services |
| Base | MySQL 8+ pour MS1/Users/MS3, MongoDB pour MS5 |
| Distribution | API Gateway Spring Cloud (8084), Eureka (8761), RabbitMQ (MS5) |
| Documentation API | springdoc-openapi / Swagger UI |
| Frontend | Angular 21 standalone, signals, zoneless, Bootstrap 5, Bootstrap Icons |
| Tests | JUnit 5, Mockito, Testcontainers, Swagger, portails Angular, API REST |

## Structure du dépôt

```
Mecanico/
├── Backend/
│   ├── api-gateway/                  # Spring Cloud Gateway (port 8084)
│   ├── eureka-server/                # Registre Eureka (port 8761)
│   ├── marketplace-service/          # Spring Boot MS3 Marketplace (port 8081)
│   ├── review-service/               # Spring Boot MS5 Review & Rating (port 8085, MongoDB)
│   └── vehicle-passport-service/     # Spring Boot MS1 (port 8082)
├── Database/
│   ├── 02_mecanico_vehicle_passport_db.sql
│   └── 03_mecanico_review_db.sql     # miroir SQL de MS5 (avis + forum)
├── Documentation/
│   ├── architecture.md               # MS1 : contrat API, modèle, règles, sécurité
│   ├── architecture-ms5.md           # MS5 : avis, notation, modération
│   ├── architecture-forum.md         # MS5 : forum général (catégories, sujets, réponses)
│   ├── testing-ms5.md                # MS5 : guide de test visuel et API
│   ├── testing-forum.md              # MS5 : guide de test du forum
│   ├── presentation-forum.md         # MS5 : support de présentation du forum
│   ├── Diagrams/ms1-class-diagram.mmd
│   ├── Diagrams/ms5-class-diagram.mmd
│   ├── Diagrams/forum-class-diagram.mmd
│   ├── Diagrams/forum-sequence.mmd
│   └── Presentation/
├── Frontend/                         # Angular MS1 + MS3 Marketplace/Dépannage + MS5 Avis/Forum (port 4201)
└── README.md
```

Dépôt voisin :

```
Mecanico-Users/
├── Backend/user-service/             # Spring Boot Users (port 8083)
├── Database/01_mecanico_users_db.sql
├── Documentation/architecture.md
└── Frontend/                         # Angular Users portal (port 4200)
```

## Bases de données

Les services MS1 et Users utilisent deux schémas MySQL indépendants :

| Base | Script | Service |
|---|---|---|
| `mecanico_users_db` | `Mecanico-Users/Database/01_mecanico_users_db.sql` | Users :8083 |
| `mecanico_vehicle_passport_db` | `Mecanico/Database/02_mecanico_vehicle_passport_db.sql` | Passport :8082 |

MS5 Review & Rating utilise MongoDB :

| Base | Service | Création |
|---|---|---|
| `mecanico_review_db` | Review :8085 | Automatique au premier démarrage (Spring Data, index compris) |

MS5 y stocke les avis (`reviews`, `review_replies`, `completed_requests`) et le forum
(`forum_categories`, `forum_threads`, `forum_posts`).

Le script [`Database/03_mecanico_review_db.sql`](Database/03_mecanico_review_db.sql) fournit le
miroir relationnel du modèle Mongo (tables d'avis, tables de forum, index, vue de notation) et
le jeu de démonstration, pour la livraison et les outils SQL.

### Import avec WAMP

1. Démarrer WAMP et vérifier que MySQL écoute sur `3306`.
2. Importer les scripts via phpMyAdmin **ou** en ligne de commande :

```bash
mysql -u root < "Mecanico-Users/Database/01_mecanico_users_db.sql"
mysql -u root < "Mecanico/Database/02_mecanico_vehicle_passport_db.sql"
```

3. Créer l'utilisateur applicatif utilisé par les deux services :

```sql
CREATE USER IF NOT EXISTS 'mecanico'@'localhost' IDENTIFIED BY 'mecanico';
GRANT ALL PRIVILEGES ON mecanico_users_db.* TO 'mecanico'@'localhost';
GRANT ALL PRIVILEGES ON mecanico_vehicle_passport_db.* TO 'mecanico'@'localhost';
FLUSH PRIVILEGES;
```

Les scripts créent les tables, le catalogue véhicules et un jeu de données de démonstration
(6 utilisateurs, 5 véhicules, entretiens, documents, rappels, notifications).

> Réinitialisation complète du jeu de démonstration : supprimer les deux bases, réimporter les
> scripts, puis redémarrer les services. Mettre `SEED_DEMO_DATA=false` en production.

## Lancement

### Avec Docker (recommandé)

Prérequis : **Docker Desktop** (ou Docker Engine + Compose v2), 8 Go de RAM.

```bash
cp .env.example .env                          # facultatif : mots de passe, ports, mémoire
docker compose --profile all up -d --build    # toute la plateforme
docker compose ps                             # attendre l'état "healthy"
```

| URL | Service |
|---|---|
| http://localhost:4201 | Front-end Angular |
| http://localhost:8084 | API Gateway (point d'entrée unique des API) |
| http://localhost:8085 | MS5 Review & Rating (direct, Swagger) |
| http://localhost:8761 | Eureka (services enregistrés) |
| http://localhost:8180 | Keycloak (realm `mecanico`, console `admin` / `admin`) |
| http://localhost:15672 | RabbitMQ (`guest` / `guest`) |

Pour ne lancer que l'infrastructure commune (et développer son microservice dans l'IDE) :
`docker compose up -d`. Profils, ajout d'un service et dépannage : voir
[CONTRIBUTING.md § 4](CONTRIBUTING.md#4-infrastructure-docker).

### Sans Docker

Prérequis : **JDK 21+**, **Maven 3.9+**, **Node.js 22+**, **npm 11+**, MySQL (WAMP).

### 1. Users service — port 8083

```bash
cd Mecanico-Users/Backend/user-service
mvn clean package
java -jar target/user-service-0.0.1-SNAPSHOT.jar
```

- Santé : http://localhost:8083/actuator/health
- Swagger : http://localhost:8083/swagger-ui.html

### 2. Passport service — port 8082

```bash
cd Mecanico/Backend/vehicle-passport-service
mvn clean package
java -jar target/vehicle-passport-service-0.0.1-SNAPSHOT.jar
```

- Santé : http://localhost:8082/actuator/health
- Swagger : http://localhost:8082/swagger-ui.html

### 3. Portail Users — port 4200

```bash
cd Mecanico-Users/Frontend
npm install
npm start -- --port 4200
```

### 4. Portail Vehicle Passport — port 4201

```bash
cd Mecanico/Frontend
npm install
npm start -- --port 4201
```

Ouvrir http://localhost:4201. Le portail interroge le Users service sur 8083 puis le service
Passport sur 8082 (voir `src/environments/environment.ts`).

### 5. Marketplace service (MS3) — port 8081

```bash
mysql -u root < "Backend/marketplace-service/scripts/create-database.sql"
cd Backend/marketplace-service
./mvnw spring-boot:run
```

Les tables sont créées par Flyway (`src/main/resources/db/migration`). Variables :
`MARKETPLACE_DB_URL`, `MARKETPLACE_DB_USERNAME`, `MARKETPLACE_DB_PASSWORD`, `SERVER_PORT`,
`CORS_ALLOWED_ORIGINS` (voir `.env.example`). Swagger : http://localhost:8081/swagger-ui.html

Dans le portail, les pages **Marketplace** (`/marketplace`) et **Roadside assistance**
(`/dispatch`, données simulées + carte Leaflet) appellent directement ce service via
`environment.marketplaceApiBaseUrl`. Le service n'est pas encore enregistré dans Eureka ni
routé par l'API Gateway.

### 6. Review service (MS5) — port 8085

Avec Docker :

```bash
docker compose --profile ms5 up -d --build
```

Ou en local, avec MongoDB sur `27017` et JDK 21 :

```bash
cd Backend/review-service
./mvnw spring-boot:run
```

- Santé : http://localhost:8085/actuator/health
- Swagger : http://localhost:8085/swagger-ui.html
- Avis : `/api/reviews/**` via la gateway (8084)
- Forum : `/api/forum/**` via la gateway (8084)

Le seeder crée les avis et le forum de démonstration au premier démarrage
(`SEED_DEMO_DATA=true`).

### Variables d'environnement utiles

| Variable | Défaut | Service |
|---|---|---|
| `DB_USER` / `DB_PASSWORD` | `mecanico` / `mecanico` | MS1, Users, MS3 |
| `JWT_SECRET` | secret de développement | **Identique dans tous les services** |
| `KEYCLOAK_JWK_SET_URI` | *(vide = désactivé)* | Passport, Review — accepte aussi les jetons Keycloak RS256 |
| `KEYCLOAK_ISSUER_URI` | *(vide)* | Passport, Review — `iss` attendu, ex. `http://localhost:8180/realms/mecanico` |
| `KEYCLOAK_AUDIENCE` | `mecanico-api` | Passport, Review |
| `CORS_ORIGINS` | `http://localhost:4200,4201` | Tous |
| `MONGODB_URI` | `mongodb://localhost:27017/mecanico_review_db` | Review (MS5) |
| `SEED_DEMO_DATA` | `true` | Tous |
| `SCHEDULER_ENABLED` | `true` | Passport |
| `DOCUMENT_SCAN_CRON` | `0 0 8 * * *` | Passport |

## Comptes de démonstration

Mot de passe commun : **`Password123!`**

| Email | Rôle | Accès véhicules |
|---|---|---|
| `admin@mecanico.tn` | `ADMIN` | Tous + scan des échéances |
| `fleet@mecanico.tn` | `FLEET_MANAGER` | Tous, réassignation possible |
| `driver@mecanico.tn` | `DRIVER` | Toyota Corolla, Volkswagen Golf |
| `driver2@mecanico.tn` | `DRIVER` | Renault Clio, Peugeot 208, Hyundai Tucson |
| `provider@mecanico.tn` | `PROVIDER` | Aucun véhicule par défaut |
| `pending@mecanico.tn` | `DRIVER` (PENDING) | Connexion refusée tant que le compte n'est pas activé |

Tous les comptes actifs peuvent consulter et alimenter le forum. Seul `ADMIN` accède à la
modération (`/forum/moderation`).

## Règles métier

### Accès

- `DRIVER` : lecture/écriture uniquement sur `owner_id = utilisateur`.
- `FLEET_MANAGER` et `ADMIN` : tous les véhicules ; peuvent définir `ownerId` à la création/édition.
- `ADMIN` seul : `POST /api/admin/scan`.
- Le kilométrage ne peut jamais diminuer.

### Score de santé

Score = `100 - pénalités` :

| Dimension | Max | Détail |
|---|---|---|
| Âge | 20 | `(années - 4) × 2` |
| Kilométrage | 20 | `(km ÷ 20 000) × 2` |
| Entretien | 25 | 15 si aucun historique ; +10 si > 12 mois ; +10 si > 15 000 km |
| Documents | 21 | 5 par document expiré, 2 par document expirant sous 30 jours |
| Rappels | 15 | 5 par rappel en retard, 2 par rappel dû |

Grades : `EXCELLENT ≥ 85`, `GOOD ≥ 70`, `FAIR ≥ 50`, `POOR < 50`.

### Automatismes

- Création d'un véhicule → 2 rappels à +10 000 km : vidange et rotation des pneus.
- Enregistrement `SERVICE` → clôt le rappel de vidange et en programme un nouveau à +10 000 km.
- Scan quotidien à 08:00 (`Africa/Tunis`) → notifications documents J-30/J-7 et rappels dus.
- Mise à jour du kilométrage → recalcul des statuts de rappels et du score.

## Documentation

- [`Documentation/architecture.md`](Documentation/architecture.md) — architecture détaillée,
  modèle de données, contrat API complet, règles de sécurité et de calcul.
- [`Documentation/Diagrams/ms1-class-diagram.mmd`](Documentation/Diagrams/ms1-class-diagram.mmd) —
  diagramme de classes Mermaid.
- [`Documentation/architecture-ms5.md`](Documentation/architecture-ms5.md) — MS5 Review & Rating :
  cycle de vie des avis, API, événements RabbitMQ, modération et pages Angular.
- [`Documentation/architecture-forum.md`](Documentation/architecture-forum.md) — forum général
  MS5 : périmètre, modèle de domaine, API, permissions et cycle de vie.
- [`Documentation/testing-ms5.md`](Documentation/testing-ms5.md) — guide de test visuel et API
  de MS5 : démarrage, jeu de données, scénarios par rôle et vérifications Swagger.
- [`Documentation/testing-forum.md`](Documentation/testing-forum.md) — guide de test du forum :
  catégories, sujets, réponses, permissions et modération.
- [`Documentation/presentation-forum.md`](Documentation/presentation-forum.md) — support de
  présentation et scénario de démonstration du forum.
- [`Documentation/Diagrams/ms5-class-diagram.mmd`](Documentation/Diagrams/ms5-class-diagram.mmd) —
  diagramme de classes MS5.
- [`Documentation/Diagrams/forum-class-diagram.mmd`](Documentation/Diagrams/forum-class-diagram.mmd) —
  diagramme de classes du forum.
- [`Documentation/Diagrams/forum-sequence.mmd`](Documentation/Diagrams/forum-sequence.mmd) —
  séquence de création d'un sujet et d'une réponse.
- `Backend/vehicle-passport-service/README.md` — guide du backend.
- `Frontend/README.md` — guide du portail Angular.
- `../Mecanico-Users/README.md` — service Users, comptes, rôles et administration.
