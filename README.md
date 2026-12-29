# Mecanico — MS1 Vehicle Passport

Microservice **Vehicle Passport** de la plateforme Mecanico : un carnet de bord numérique par
véhicule (entretien, documents administratifs, kilométrage, rappels) avec un score de santé
déterministe, accompagné d'un portail Angular.

> Module AWD — Architecture Web Distribuée — 2026-2027

Le service **Users** (authentification, profils, rôles, adresses, administration) est intégré
dans `Backend/user-service`.

## Sommaire

- [Architecture](#architecture)
- [Fonctionnalités](#fonctionnalités)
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
    A[Angular<br/>Vehicle Passport :4201] -->|/api/auth| U[Users service :8083]
    A -->|/api/** + JWT| P[Passport service :8082]
    B[Angular<br/>Users portal :4200] --> U
    U --> UDB[(mecanico_users_db)]
    P --> VDB[(mecanico_vehicle_passport_db)]
```

- Le portail Passport s'authentifie auprès du **Users service** (8083) et réutilise le même JWT
  pour appeler le service Passport (8082).
- Les services passent par **Eureka Discovery Server (`:8761`)** et **Spring Cloud API Gateway (`:8084`)** *(port `8084` utilisé car `8080` est réservé par Oracle TNSLSNR sous Windows)*.
- Keycloak n'est pas encore déployé : l'authentification actuelle repose sur JWT HS256 partagé (`JWT_SECRET`).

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

## Stack technique

| Couche | Technologie |
|---|---|
| Backend | Java 21, Spring Boot 3.5, Spring Security, Spring Data JPA, Bean Validation |
| JWT | JJWT 0.12 (HS256), filtre d'authentification partagé avec le Users service |
| Base | MySQL 8+ (WAMP), base par service |
| Documentation API | springdoc-openapi / Swagger UI |
| Frontend | Angular 21 standalone, signals, zoneless, Bootstrap 5, Bootstrap Icons |
| Tests manuels | Swagger, portails Angular, API REST |

## Structure du dépôt

```
Mecanico/
├── Backend/
│   ├── eureka-server/                # Netflix Eureka Discovery Server (port 8761)
│   ├── api-gateway/                  # Spring Cloud Gateway (port 8084)
│   ├── vehicle-passport-service/     # Spring Boot MS1 Vehicle Passport (port 8082)
│   ├── user-service/                 # Spring Boot Users & Auth (port 8083)
│   ├── marketplace-service/          # Spring Boot MS3 Marketplace (port 8085)
│   ├── dispatch-service/             # Spring Boot MS3 Dispatch & Tracking (port 8086)
│   ├── billing-service/              # Spring Boot MS6 Billing & Payment (port 8087)
│   ├── provider-service/             # Spring Boot MS4 Providers & Garages (port 8088)
│   ├── request-service/              # Spring Boot MS2 Service Requests (port 8089)
│   └── review-service/               # Spring Boot MS5 Reviews & Ratings (port 8090)
├── Database/
│   ├── docker-init/00_create_mecanico_user.sql
│   ├── 01_mecanico_users_db.sql
│   ├── 02_mecanico_vehicle_passport_db.sql
│   ├── 03_mecanico_marketplace_db.sql
│   ├── 04_mecanico_dispatch_db.sql
│   ├── 05_mecanico_provider_db.sql
│   └── 06_mecanico_review_db.sql
├── Documentation/
│   ├── architecture.md               # contrat API, modèle, règles, sécurité
│   ├── users-architecture.md         # architecture et contrat API Users
│   ├── Diagrams/ms1-class-diagram.mmd
│   └── Presentation/
├── docs/billing-ms6-audit/           # rapport d'audit MS6, PDF, CSV et captures UI
├── Frontend/
│   ├── users-portal/                 # Angular Users & Backoffice Admin/Billing (port 4200)
│   ├── vehicle-passport-portal/      # Angular Vehicle Passport (port 4201)
│   └── marketplace-portal/           # Angular Marketplace & Live Tracking (port 4202)
├── docker-compose.yml                # Stack complète Validation 2 (12 conteneurs)
└── README.md
```

## Microservices & Ports

| Service | Port | Eureka ID | Base de données | Swagger UI |
|---|---|---|---|---|
| `eureka-server` | `8761` | Server | — | http://localhost:8761 |
| `api-gateway` | `8084` | `MECANICO-API-GATEWAY` | — | `/actuator/health` |
| `vehicle-passport-service` | `8082` | `MECANICO-VEHICLE-PASSPORT-SERVICE` | `mecanico_vehicle_passport_db` (MySQL) | http://localhost:8082/swagger-ui.html |
| `user-service` | `8083` | `MECANICO-USER-SERVICE` | `mecanico_users_db` (MySQL) | http://localhost:8083/swagger-ui.html |
| `marketplace-service` | `8085` | `MARKETPLACE-SERVICE` | `mecanico_marketplace_db` (MySQL) | http://localhost:8085/swagger-ui.html |
| `dispatch-service` | `8086` | `DISPATCH-SERVICE` | `mecanico_dispatch_db` (MySQL) | http://localhost:8086/swagger-ui.html |
| `billing-service` (**MS6**) | `8087` | `BILLING-SERVICE` | H2 (local) / `mecanico_billing_db` (Docker MySQL `:3317`) | http://localhost:8087/swagger-ui.html |
| `provider-service` | `8088` | `PROVIDER-SERVICE` | `mecanico_provider_db` (MySQL) | http://localhost:8088/swagger-ui.html |
| `request-service` | `8089` | `REQUEST-SERVICE` | H2 embarquée | http://localhost:8089/swagger-ui.html |
| `review-service` | `8090` | `MECANICO-REVIEW-SERVICE` | `mecanico_review_db` (MySQL) | http://localhost:8090/swagger-ui.html |

## Bases de données

| Base | Script | Service |
|---|---|---|
| `mecanico_users_db` | `Database/01_mecanico_users_db.sql` | Users :8083 |
| `mecanico_vehicle_passport_db` | `Database/02_mecanico_vehicle_passport_db.sql` | Passport :8082 |
| `mecanico_marketplace_db` | `Database/03_mecanico_marketplace_db.sql` (+ Flyway) | Marketplace :8085 |
| `mecanico_dispatch_db` | `Database/04_mecanico_dispatch_db.sql` (+ Flyway) | Dispatch :8086 |
| `mecanico_provider_db` | `Database/05_mecanico_provider_db.sql` | Provider :8088 |
| `mecanico_review_db` | `Database/06_mecanico_review_db.sql` | Review :8090 |
| `mecanico_billing_db` | Auto-créée par Hibernate (`mysql-billing` :3317 / H2 en local) | Billing :8087 |

### Import avec WAMP

1. Démarrer WAMP et vérifier que MySQL écoute sur `3306`.
2. Importer les scripts via phpMyAdmin **ou** en ligne de commande :

```bash
mysql -u root < "Database/01_mecanico_users_db.sql"
mysql -u root < "Database/02_mecanico_vehicle_passport_db.sql"
mysql -u root < "Database/03_mecanico_marketplace_db.sql"
mysql -u root < "Database/04_mecanico_dispatch_db.sql"
```

3. Créer l'utilisateur applicatif (MySQL 8.4+ / `caching_sha2_password`) :

```sql
CREATE USER IF NOT EXISTS 'mecanico'@'localhost' IDENTIFIED WITH caching_sha2_password BY 'mecanico';
CREATE USER IF NOT EXISTS 'mecanico'@'%' IDENTIFIED WITH caching_sha2_password BY 'mecanico';
GRANT ALL PRIVILEGES ON `mecanico_%`.* TO 'mecanico'@'localhost';
GRANT ALL PRIVILEGES ON `mecanico_%`.* TO 'mecanico'@'%';
FLUSH PRIVILEGES;
```

Les scripts créent les tables, le catalogue véhicules et un jeu de données de démonstration
(6 utilisateurs, 5 véhicules, entretiens, documents, rappels, notifications).

> Réinitialisation complète du jeu de démonstration : supprimer les deux bases, réimporter les
> scripts, puis redémarrer les services. Mettre `SEED_DEMO_DATA=false` en production.

## Lancement

Prérequis : **JDK 21+**, **Maven 3.9+**, **Node.js 22+**, **npm 11+**, **Docker Desktop** (WSL 2) ou MySQL (WAMP).

### Lancement Docker Compose (Validation 2 — 12 conteneurs)

Les `Dockerfile` de `Backend/*` copient directement les JARs pré-compilés (`target/*.jar`) pour un build rapide et fiable hors ligne.

```powershell
# 1. Démarrer toute la stack backend + MySQL Docker (WAMP :3306 reste intact)
docker compose up --build -d

# 2. Vérifier l'état des 12 conteneurs
docker compose ps

# 3. Lancer le Backoffice Angular (Users & Admin Billing)
cd Frontend/users-portal
npm start -- --port 4200
```

- Bases Docker isolées : `mysql-core` sur **`3316:3306`** et `mysql-billing` sur **`3317:3306`**.
- API Gateway exposée sur **`http://localhost:8084`** (`8080` réservé par Oracle TNSLSNR).

### Lancement local en un clic (IntelliJ IDEA ou PowerShell)

- **IntelliJ IDEA** : sélectionner la configuration **`Mecanico - Start All`** dans la barre d'exécution en haut à droite. Elle démarre les 6 services Spring Boot, les 3 portails Angular et affiche dans la console tous les ports et liens cliquables (`00 Mecanico Service Links`).
- **PowerShell** : exécuter `.\start-all.ps1` (ou `.\print-links.ps1` pour afficher uniquement le récapitulatif des ports et URLs).

### 1. Users service — port 8083

```bash
cd Backend/user-service
mvn clean package
java -jar target/user-service-0.0.1-SNAPSHOT.jar
```

- Santé : http://localhost:8083/actuator/health
- Swagger : http://localhost:8083/swagger-ui.html

### 2. Passport service — port 8082

```bash
cd Backend/vehicle-passport-service
mvn clean package
java -jar target/vehicle-passport-service-0.0.1-SNAPSHOT.jar
```

- Santé : http://localhost:8082/actuator/health
- Swagger : http://localhost:8082/swagger-ui.html

### 3. Portail Users — port 4200

```bash
cd Frontend/users-portal
npm install
npm start -- --port 4200
```

### 4. Portail Vehicle Passport — port 4201

```bash
cd Frontend/vehicle-passport-portal
npm install
npm start -- --port 4201
```

### 5. Portail Marketplace & Live Tracking — port 4202

```bash
cd Frontend/marketplace-portal
npm install
npm start
```

Ouvrir http://localhost:4201. Le portail interroge le Users service sur 8083 puis le service
Passport sur 8082 (voir `src/environments/environment.ts`).

### Variables d'environnement utiles

| Variable | Défaut | Service |
|---|---|---|
| `DB_USER` / `DB_PASSWORD` | `mecanico` / `mecanico` | Les deux |
| `JWT_SECRET` | secret de développement | **Identique dans les deux services** |
| `CORS_ORIGINS` | `http://localhost:4200,4201` | Les deux |
| `SCHEDULER_ENABLED` | `true` | Passport |
| `DOCUMENT_SCAN_CRON` | `0 0 8 * * *` | Passport |
| `SEED_DEMO_DATA` | `true` | Les deux |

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

## MS6 — Billing & Payment Service (`:8087`)

Fonctionnalités avancées intégrées dans `Backend/billing-service` et le Backoffice (`Frontend/users-portal` → `/admin/billing`) :

- **QR Code de vérification (ZXing)** : intégré en bas à droite des PDFs avec endpoint `GET /billing/invoices/{id}/verify`.
- **Avoir de remboursement PDF** : en statut `REFUNDED`, génère `Avoir_AV-2026-{id}.pdf` avec en-tête `AVOIR / REMBOURSEMENT`, référence facture d'origine `FAC-2026-{id}` et montants négatifs.
- **Emails automatisés HTML + PDF (`@Async`)** : envoi Gmail SMTP configurable (`MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `billing.mail.enabled`) à chaque transition (`PENDING`, `CANCELLED`, `PAID` + PDF, `REFUNDED` + Avoir PDF).
- **Programme de fidélité & niveaux** : `loyaltyPoints` crédités au paiement (`floor(total)`), passages automatiques `SILVER` (`≥ 100 pts`, `-5%`) et `GOLD` (`≥ 300 pts`, `-15%`), rédemption optionnelle (`100 pts = 5 TND`), barre de progression et modale de confirmation dans le Backoffice.
- **Export CSV compatible Excel FR/TN** : `GET /billing/revenue/{providerId}/export` avec BOM UTF-8 (`\uFEFF`), séparateur `;` et colonne `Provider` résolue avec le nom réel du garage.
- **Inter-service OpenFeign + Resilience4j** : résolution des emails/noms via `mecanico-user-service` et `provider-service`, protégée par `@CircuitBreaker` avec fallbacks propres.

## Documentation

- [`docs/billing-ms6-audit/documents/verification_report.md`](docs/billing-ms6-audit/documents/verification_report.md) — rapport de vérification MS6, PDFs, CSV et captures UI.
- [`Documentation/architecture.md`](Documentation/architecture.md) — architecture détaillée,
  modèle de données, contrat API complet, règles de sécurité et de calcul.
- [`Documentation/Diagrams/ms1-class-diagram.mmd`](Documentation/Diagrams/ms1-class-diagram.mmd) —
  diagramme de classes Mermaid.
- `Backend/vehicle-passport-service/README.md` — guide du backend.
- `Frontend/README.md` — guide du portail Angular.
- `../Mecanico-Users/README.md` — service Users, comptes, rôles et administration.
