# Démonstration Provider

## Construire et démarrer en local

Depuis la racine du dépôt, exécuter les commandes suivantes dans PowerShell avec Docker Desktop démarré, Maven et un JDK 17 ou 21.

```powershell
cd Backend/provider-service
mvn clean install
docker compose config --quiet
docker compose build provider
```

Maven exécute les tests et crée le JAR dans `target/`. Compose construit l’image `mecanico-provider:1.0.0` à partir du Dockerfile. La commande Docker équivalente pour cette étape est `docker build -t mecanico-provider:1.0.0 .`.

Pour la démo via la Gateway, démarrer l’Eureka et la Gateway du projet sur les ports 8761 et 8084, et arrêter une éventuelle instance Java locale de Provider. Pour une démo autonome via le port 18088, définir `PROVIDER_DISCOVERY` à `false`.

```powershell
$env:PROVIDER_DISCOVERY = "true"
docker compose up -d --no-build --wait db provider
docker compose ps db provider
docker compose logs --tail 30 provider
curl.exe --fail http://localhost:18088/actuator/health
```

Compose démarre la base MySQL dédiée et attend son état `healthy` avant de démarrer Provider. Provider se connecte à `db:3306` sur le réseau Compose. Le volume nommé `provider-data` conserve les données MySQL. Le port 8088 du conteneur est publié sur `127.0.0.1:18088`. Avec la découverte activée, Provider joint Eureka via `host.docker.internal:8761` et annonce le port 18088 à la Gateway sur l’hôte.

## Vérifier la démo

Vérifier que `PROVIDER-SERVICE` apparaît dans Eureka sur http://localhost:8761 et tester la recherche via la Gateway.

```powershell
curl.exe --fail "http://localhost:8084/api/providers/quotes?service=TOWING_LOCAL&lat=35.8256&lng=10.63699&at=2027-01-05T20:00&radiusKm=60"
```

La recherche affiche l’offre de Sousse Dépannage Express au tarif enregistré dans MySQL. Swagger est accessible sur http://localhost:8084/api/providers/docs et le schéma sur http://localhost:8084/provider-service/v3/api-docs. Le Swagger direct est accessible sur http://localhost:18088/swagger-ui.html.

Pour arrêter la démo en conservant le volume MySQL, utiliser `docker compose stop provider db`.

Dans la page Prestataires, choisir le remorquage local, saisir 35.8256 et 10.63699 (Sousse) et une date à 20 h (heure de Tunis). Les offres actives ouvertes sont classées par tarif estimé. Pour tester la fermeture exceptionnelle de la fiche de démo, se connecter avec un compte administrateur, déclarer la fermeture, relancer la recherche puis lever la fermeture. Un créneau de nuit se prolonge le lendemain jusqu’à son heure de fin exclue.

Pour observer les recherches, lancer `docker compose --profile monitoring up -d` et ouvrir Grafana sur http://localhost:13000 (première connexion admin/admin). Ouvrir le tableau Provider et effectuer plusieurs recherches.

Importer `Provider.postman_collection.json` pour rejouer les lectures via la Gateway. Le test de latitude invalide doit retourner HTTP 400 au format Problem Details. Deux plages qui se chevauchent provoquent HTTP 409.

## Comptes et droits dans Prestataires

- **Client** correspond au rôle existant `DRIVER` du service Comptes. L’inscription depuis Prestataires connecte le client et le renvoie au comparateur. Le client peut consulter les fiches publiques, comparer et suivre le lien vers l’espace Dépannage.
- **Prestataire** peut créer sa fiche et gérer ses propres prestations, horaires et disponibilités. Son identifiant de compte issu du JWT est enregistré comme propriétaire de la fiche.
- **Administrateur** peut gérer toutes les fiches, y compris les fiches du jeu de démonstration et leur statut.

Les lectures du catalogue restent publiques. Les écritures exigent un en-tête `Authorization: Bearer <jeton>`. La Gateway renvoie les réponses de Provider, avec HTTP 401 quand la session est absente ou invalide et HTTP 403 quand le rôle ou le propriétaire ne permet pas l’action. Pour un environnement utilisant une clé personnalisée, fournir le même `JWT_SECRET` au service Comptes et au conteneur Provider.

## Estimation routière avec openrouteservice

Pour activer le calcul, configurez `ORS_API_KEY` dans votre session PowerShell avant de démarrer le conteneur Provider.

```powershell
$env:PROVIDER_DISCOVERY = "true"
docker compose up -d --no-build --wait db provider
curl.exe --fail "http://localhost:8084/api/providers/quotes?service=TOWING_LOCAL&lat=35.8330&lng=10.6370&at=2027-01-05T20:00&radiusKm=60"
```

`distanceType=ROAD` indique un trajet d’approche. `distanceKm` est arrondie à deux décimales et utilisée pour le tarif (`basePrice + distanceKm × pricePerKm`). `travelTimeMinutes` indique les minutes de conduite estimées, arrondies à l’entier supérieur. Si l’API échoue, si aucun trajet ne remonte ou si la clé est absente, Provider renvoie une estimation `STRAIGHT_LINE` avec `travelTimeMinutes=null`. Le portail indique la méthode utilisée pour chaque offre.

## Météo au lieu d’intervention

Le comparateur déclenche une lecture indépendante des prévisions Open-Meteo pour le lieu et la date sélectionnés. Les prévisions sont disponibles pour les créneaux futurs d’aujourd’hui et des sept jours suivants, en heure de Tunis. La météo informe le client. Le tarif, la disponibilité et la durée de trajet suivent leurs propres règles.

```powershell
$tomorrow = (Get-Date).AddDays(1).ToString('yyyy-MM-dd')
Invoke-RestMethod "http://localhost:8084/api/providers/weather?lat=36.8700&lng=10.3200&at=${tomorrow}T12:00"
```

Choisir la même date et le même lieu dans le comparateur pour voir l’indication. L’API météo renvoie `AVAILABLE`, `OUTSIDE_FORECAST` ou `UNAVAILABLE`. L’API publique Open-Meteo est utilisée pour la démo académique et ne demande pas de clé.
