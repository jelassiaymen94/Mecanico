# Mecanico - Provider Service (MS4)
## Catalogue des Prestataires Automobiles

Projet microservices **Mecanico** (Plateforme type Uber pour l'assistance routière, dépannage, mécanique, remorquage, carburant, recharge VE et parking).

Ce dossier contient l'implémentation complète du **Microservice 4 : Provider Service** :
- **Backend** : Spring Boot 3 + Spring Data JPA + MySQL + OpenAPI / Swagger
- **Découverte** : Eureka Server (port 8761), avec enregistrement des services Spring
- **API Gateway** : Spring Cloud Gateway (port 8081), routage vers les services enregistrés
- **Frontend** : Angular (Standalone Components)

---

## 📋 Responsabilités du Service (Conformes aux Spécifications)

1. **Gérer le catalogue** : Créer, modifier, désactiver et supprimer les prestataires automobiles (`MECHANIC`, `TOWING`, `FUEL`, `EV_CHARGING`, `PARKING`).
2. **Gérer les offres et les prix** : Services proposés avec prix de base, prix par kilomètre et durée estimée d'intervention (`updatePrice()`).
3. **Gérer les disponibilités** : Grille horaire hebdomadaire par jour, disponibilité 24h/24 et statut actuel (`isOpenNow()`, `deactivate()`, `updateRating()`).

---

## 🗄️ Modèle de Données & Schéma MySQL

Base de données : `mecanico_provider_db`

### 1. `Provider` (Table `providers`)
- `id` (Long, PK)
- `userId` (String) - Identifiant lié au compte utilisateur
- `name` (String) - Nom du garage ou de la société
- `type` (Enum: `MECHANIC`, `TOWING`, `FUEL`, `EV_CHARGING`, `PARKING`)
- `description` (TEXT)
- `phone`, `email`, `address`, `city`
- `latitude`, `longitude` (pour la recherche par géolocalisation Uber-like)
- `status` (Enum: `ACTIVE`, `INACTIVE`, `SUSPENDED`)
- `available` (Boolean) - Disponibilité immédiate
- `price` (Decimal) - Prix à partir de
- `ratingAvg` (Double), `ratingCount` (Integer)
- `createdAt`, `updatedAt` (Timestamp)
- **Méthodes métier** : `updateRating(note)`, `deactivate()`

### 2. `ServiceOffering` (Table `service_offerings`)
- `id` (Long, PK)
- `providerId` (Long, FK)
- `serviceType` (Enum: `OIL_CHANGE`, `TIRE_REPAIR`, `TOWING_LOCAL`, `TOWING_LONG`, `BATTERY_JUMP`, `EV_CHARGE_FAST`, `EV_CHARGE_SLOW`)
- `basePrice` (Decimal)
- `pricePerKm` (Decimal)
- `estimatedDuration` (Integer, minutes)
- `active` (Boolean)
- **Méthode métier** : `updatePrice(basePrice, pricePerKm)`

### 3. `AvailabilitySlot` (Table `availability_slots`)
- `id` (Long, PK)
- `providerId` (Long, FK)
- `dayOfWeek` (Integer: 1 = Lundi ... 7 = Dimanche)
- `openTime` (Time), `closeTime` (Time)
- `available24h` (Boolean)

---

## Démarrage et démonstration

### Prérequis

- Java 17+, Maven et Node.js/npm
- XAMPP MySQL démarré sur le port 3306 pour utiliser la base configurée

### Démarrer toute l'application

Depuis la racine du projet, double-cliquez `run-microservices.bat`. Il ouvre Eureka, l'API Gateway, le Provider Service et Angular dans des fenêtres séparées. Le frontend installe ses dépendances npm au premier lancement si nécessaire. Gardez ces fenêtres ouvertes pendant la démonstration.

### Vérifier chaque partie

1. Eureka : ouvrez [http://localhost:8761](http://localhost:8761). `API-GATEWAY` et `PROVIDER-SERVICE` doivent apparaître avec le statut `UP`.
2. Santé de la Gateway : ouvrez [http://localhost:8081/actuator/health](http://localhost:8081/actuator/health). La réponse attendue contient `"status":"UP"`.
3. API à travers la Gateway : ouvrez [http://localhost:8081/api/providers](http://localhost:8081/api/providers) ou exécutez `Invoke-RestMethod http://localhost:8081/api/providers` dans PowerShell.
4. Frontend : ouvrez [http://localhost:4200](http://localhost:4200).
5. Swagger : ouvrez [http://localhost:8084/swagger-ui.html](http://localhost:8084/swagger-ui.html) pour essayer les endpoints directement.

Un résultat `503` de la Gateway signifie généralement que le Provider Service n'est pas enregistré ou disponible. Vérifiez son statut dans Eureka et sa fenêtre de démarrage. Si MySQL n'est pas démarré, le Provider Service configuré pour MySQL peut échouer au démarrage.

### Démonstration sans MySQL

`run-swagger.bat` lance uniquement le Provider Service avec le profil `swagger` et sa base H2 temporaire. Cette option sert à présenter Swagger sans XAMPP; elle ne démarre pas Eureka, la Gateway ni Angular.

### Commandes de validation

Depuis la racine, `mvn test` exécute les tests et compile les trois applications Java. Depuis `frontend`, `npm run build` compile Angular.

## Présenter l'architecture et répondre aux questions

- **Pourquoi Eureka ?** Les services s'y enregistrent sous un nom logique. La Gateway peut les découvrir sans coder l'adresse du Provider Service en dur.
- **Quel est le rôle de la Gateway ?** C'est le point d'entrée HTTP du frontend. La route `/api/**` est transmise à `lb://provider-service`; Eureka fournit l'instance enregistrée.
- **Quel est le trajet d'une requête ?** Angular appelle le port 8081, la Gateway consulte le service enregistré dans Eureka et transmet la requête au Provider Service sur son port 8084.
- **Que signifie `UP` dans Eureka ?** Le service a annoncé son état comme disponible. Il faut également vérifier la réponse réelle de l'API; un statut `UP` seul ne prouve pas qu'une opération métier fonctionne.
- **À quoi servent MySQL et H2 ?** MySQL conserve les données pour le lancement normal. Le profil `swagger` utilise une base H2 temporaire de démonstration.
- **Comment vérifier le résultat ?** Vérifier les statuts Eureka, appeler `/actuator/health`, puis tester `GET /api/providers` à travers la Gateway. Les tests automatisés sont lancés avec `mvn test`.

Présentez les choix que vous comprenez et décrivez précisément ce que vous avez réellement modifié. Si vous ne connaissez pas une réponse, dites-le et expliquez comment vous la vérifieriez plutôt que de deviner.

---

## 📡 Endpoints REST de l'API (Provider Service)

| Méthode | URL | Description |
| :--- | :--- | :--- |
| `GET` | `/api/providers` | Liste et filtres (`type`, `city`, `status`, `available`, `query`) |
| `GET` | `/api/providers/{id}` | Détails d'un prestataire avec ses offres et horaires |
| `GET` | `/api/providers/nearby` | Recherche géolocalisée par rayon (`latitude`, `longitude`, `radiusKm`) |
| `GET` | `/api/providers/{id}/is-open-now` | Vérifie si le prestataire est ouvert en temps réel |
| `POST` | `/api/providers` | Créer un nouveau prestataire |
| `PUT` | `/api/providers/{id}` | Mettre à jour un prestataire |
| `DELETE` | `/api/providers/{id}` | Supprimer un prestataire |
| `PATCH` | `/api/providers/{id}/deactivate` | Désactiver le prestataire (`deactivate()`) |
| `PATCH` | `/api/providers/{id}/status` | Modifier statut (`ACTIVE`, `INACTIVE`, `SUSPENDED`) |
| `PATCH` | `/api/providers/{id}/availability` | Activer/Désactiver disponibilité immédiate |
| `POST` | `/api/providers/{id}/rating` | Recalculer note moyenne (`updateRating()`) |
| `GET` | `/api/providers/{id}/services` | Obtenir les offres de prestations d'un prestataire |
| `POST` | `/api/providers/{id}/services` | Ajouter une prestation |
| `PATCH` | `/api/services/{id}/price` | Mettre à jour le prix de base et par km (`updatePrice()`) |
| `DELETE` | `/api/services/{id}` | Supprimer une prestation |
| `GET` | `/api/providers/{id}/availability` | Obtenir les horaires de la semaine |
| `PUT` | `/api/providers/{id}/availability/weekly` | Configurer la grille hebdomadaire complète (7 jours) |
