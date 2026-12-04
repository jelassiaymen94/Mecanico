# Guide de test visuel — MS5 Review & Rating

> Module AWD — Architecture Web Distribuée — 2026-2027
>
> Ce guide vérifie de bout en bout le service MS5 et ses cinq pages Angular : démarrage,
> jeu de données, cycle de vie des avis, notes, réponses prestataire et modération.

## 1. Prérequis

- Docker Desktop démarré (moteur Linux).
- Node.js 22+ et npm 11+.
- JDK 21 uniquement pour lancer le backend hors Docker (`JAVA_HOME`).
- Le service Users (8083) est **optionnel** : le guide propose une session de test locale
  lorsqu'il n'est pas disponible.

## 2. Démarrer l'infrastructure et MS5

Depuis la racine du dépôt :

```bash
docker compose --profile ms5 up -d --build
```

Le premier build peut prendre quelques minutes. Attendre que les conteneurs soient sains :

```bash
docker compose ps
```

| URL | Résultat attendu |
|---|---|
| http://localhost:8085/actuator/health | `{"status":"UP"}` |
| http://localhost:8085/swagger-ui.html | Swagger UI |
| http://localhost:8084/actuator/health | `{"status":"UP"}` |
| http://localhost:8761 | Eureka avec `MECANICO-REVIEW-SERVICE` |
| http://localhost:15672 | RabbitMQ (`guest` / `guest`) |

Vérifier le jeu de données :

```bash
docker compose exec mongodb mongosh --quiet \
  --eval 'const d=db.getSiblingDB("mecanico_review_db"); printjson({reviews:d.reviews.countDocuments(),replies:d.review_replies.countDocuments(),requests:d.completed_requests.countDocuments()})'
```

Attendu : `{ "reviews": 12, "replies": 3, "requests": 18 }`.

```bash
docker compose logs --tail=30 review-service
```

Attendu : `Demo seed: 18 completed requests registered`, `Demo seed: 12 reviews registered`,
`Started ReviewServiceApplication`.

## 3. Démarrer le portail Angular

```bash
cd Frontend
npm install
npm start -- --port 4201
```

Ouvrir **http://localhost:4201**.

> Utiliser uniquement les ports **4200** ou **4201** : ce sont les origines autorisées par
> le gateway et par le CORS de MS5.

## 4. Authentification

### 4.1 Connexion réelle (si le service Users tourne)

Mot de passe commun : **`Password123!`**

| Email | Rôle |
|---|---|
| `admin@mecanico.tn` | `ADMIN` |
| `fleet@mecanico.tn` | `FLEET_MANAGER` |
| `driver@mecanico.tn` | `DRIVER` |
| `driver2@mecanico.tn` | `DRIVER` |
| `provider@mecanico.tn` | `PROVIDER` |
| `pending@mecanico.tn` | `DRIVER` en attente (connexion refusée) |

Les données de démonstration supposent les identifiants Users suivants :
admin=1, fleet=2, driver=3, driver2=4, provider=5, pending=6. Si la base Users utilise
d'autres identifiants, passer à la session locale ci-dessous.

### 4.2 Session locale sans service Users

Créer le fichier `ms5-session.mjs` dans le dossier courant avec le script de l'annexe A
(ou dans `$env:TEMP` sous Windows, en adaptant le chemin des commandes). Puis :

```bash
node ms5-session.mjs 3 DRIVER
```

La commande affiche une ligne `localStorage.setItem(...); location.href = ...`.

1. Ouvrir http://localhost:4201.
2. `F12` → **Console**.
3. Coller la ligne et valider.

Le script accepte `ADMIN`, `FLEET_MANAGER`, `DRIVER` et `PROVIDER` :

| Rôle | ID | Commande |
|---|---:|---|
| Admin | 1 | `node ms5-session.mjs 1 ADMIN` |
| Gestionnaire de flotte | 2 | `node ms5-session.mjs 2 FLEET_MANAGER` |
| Conducteur | 3 | `node ms5-session.mjs 3 DRIVER` |
| Conducteur 2 | 4 | `node ms5-session.mjs 4 DRIVER` |
| Prestataire | 5 | `node ms5-session.mjs 5 PROVIDER` |
| Conducteur 6 | 6 | `node ms5-session.mjs 6 DRIVER` |

Pour changer de rôle : relancer la commande et coller la nouvelle ligne dans le même
navigateur (même origine).

> Le script signe un JWT HS256 avec le secret de développement par défaut. Il ne doit
> jamais être utilisé hors démonstration. Si `JWT_SECRET` est modifié, exporter la même
> valeur avant de lancer le script.

## 5. Scénarios à tester

### 5.1 Navigation et gardes

| Vérification | Résultat attendu |
|---|---|
| Entrée **Reviews** dans la barre latérale | Toujours présente |
| `DRIVER` / `FLEET_MANAGER` | Ni « Reviews received », ni « Review moderation » |
| `PROVIDER` | « Reviews received » apparaît |
| `ADMIN` | « Review moderation » apparaît |
| `DRIVER` ouvre `/reviews/moderation` | Redirection vers `/dashboard` (`adminGuard`) |
| Session absente ou token corrompu | Redirection vers `/login` après un 401 |
| Titre dans la barre supérieure | « My reviews », « Leave a review », « Reviews received », « Review moderation », « Provider reviews » |

### 5.2 `/reviews/mine` — Mes avis

Se connecter en **DRIVER (id 3)**.

Deux cartes attendues :

| Demande | Étoiles | Statut | Contenu |
|---|---:|---|---|
| `#2003` | 5 | **Publié** | « Diagnostic précis, voiture prête le jour même. » + réponse prestataire |
| `#2009` | 5 | **Signalé** | « Réparation efficace, merci pour le dépannage. » |

Vérifier aussi :

- le rendu des étoiles et les couleurs des badges ;
- le bloc de réponse sous `#2003` ;
- l'absence du bouton **Modifier** sur `#2009` (non éditable), mais la présence de **Retirer** ;
- l'en-tête `2 avis`.

Cliquer sur **Laisser un avis**.

### 5.3 `/reviews/new` — Créer un avis

Une seule demande éligible est attendue : **Demande #1003**, **Prestataire #4**.

1. Garder `#1003`, sélectionner 5 étoiles.
2. Saisir `Test visuel MS5 — prestation impeccable.`
3. Cliquer sur **Publier l'avis**.

Attendu :

- toast « Merci ! Votre avis est publié. » ;
- retour sur `/reviews/mine` avec une troisième carte Demande `#1003`, 5 étoiles, **Publié** ;
- `/reviews/new` affiche l'état vide « Aucune demande à évaluer » ;
- `/reviews/provider/4` passe de **3.0 / 1** à **4.0 / 2**.

Modifier ensuite cet avis :

1. **Modifier** → 3 étoiles + commentaire modifié → **Enregistrer**.
2. Attendu : toast « Avis mis à jour. », carte actualisée, prestataire 4 revenu à **3.0 / 2**.

Puis le retirer :

1. **Retirer** → confirmer.
2. Attendu : toast « Avis retiré. », carte **Retiré**, prestataire 4 à **3.0 / 1**.
3. `/reviews/new` ne repropose pas `#1003` : une demande terminée reste consommée.

### 5.4 `/reviews/inbox` — Réponses prestataire

Réinitialiser les données pour repartir d'une base propre (voir §7), puis se connecter en
**PROVIDER (id 5)**.

Attendu :

- la barre latérale affiche **Reviews received** ;
- note **4.0**, **1 avis reçu** ;
- carte Demande `#2005`, Client `#5`, 4 étoiles,
  « Le remorquage est arrivé en moins de 30 minutes. » ;
- bouton **Répondre** (aucune réponse existante).

1. Répondre `Merci pour votre retour, à bientôt.` → **Publier la réponse**.
2. Attendu : toast « Réponse publiée. », réponse affichée, bouton **Modifier ma réponse**.
3. Modifier le texte → attendu : toast « Réponse mise à jour. ».
4. **Voir ma vitrine** → `/reviews/provider/me`.
5. Attendu : **4.0**, **1 avis publié**, avis `#2005` et réponse visibles.

### 5.5 Signaler un avis puis le restaurer

Rester en **DRIVER (id 3)** et ouvrir `/reviews/provider/5`.

Attendu : vitrine du prestataire 5, note **4.0 / 1**, avis `#2005`, bouton **Signaler**
(l'avis appartient au client 5).

1. **Signaler** → motif `Contenu à vérifier` → valider.
2. Attendu : toast de succès, avis retiré de la vitrine, note **0.0 / 0**.

Passer en **ADMIN (id 1)** :

1. Ouvrir `/reviews/moderation` → filtre **Signalés**.
2. Attendu : avis `#2005`, badge **Signalé**, motif affiché.
3. Cliquer sur le bouton **Publiés** (transition FLAGGED → PUBLISHED).
4. Valider le prompt (commentaire facultatif).
5. Attendu : l'avis quitte le filtre, la vitrine prestataire 5 revient à **4.0 / 1**,
   réponse toujours présente.

### 5.6 `/reviews/moderation` — Transitions administrateur

Réinitialiser les données, puis se connecter en **ADMIN (id 1)**.

Compteurs initiaux attendus :

| Indicateur | Valeur |
|---|---:|
| Total | 12 |
| Note moyenne | 3.88 |
| Publiés | 8 |
| En attente | 1 |
| Signalés | 1 |
| Retirés | 1 |

Le bandeau affiche six cartes (total, moyenne, publiés, en attente, signalés, retirés) ;
le compteur des rejetés se vérifie via le filtre **Rejetés**, qui doit contenir `#2012`.

Les filtres **Tous / En attente / Publiés / Signalés / Retirés / Rejetés** doivent filtrer
la liste.

1. **PENDING → PUBLISHED**
   - Filtre **En attente** → `#2011` (2 étoiles).
   - Cliquer sur **Publiés**, valider.
   - Attendu : en attente 0, publiés 9, total **12**, moyenne **3.67**.

2. **PUBLISHED → REMOVED → PUBLISHED**
   - Filtre **Publiés** → `#2007` (3 étoiles).
   - Cliquer sur **Retirés**, valider.
   - Attendu : publiés 8, retirés 2, moyenne **3.75**.
   - Filtre **Retirés** → `#2007` présent.
   - Cliquer sur **Publiés** pour restaurer.
   - Attendu : publiés 9, retirés 1, moyenne **3.67**.

3. **REJECTED terminal**
   - Filtre **Rejetés** → `#2012`.
   - Attendu : aucun bouton d'action, mention **État terminal**.

### 5.7 Cas limites et sécurité

| Test | Résultat attendu |
|---|---|
| `DRIVER` ouvre `/reviews/moderation` | Redirection vers `/dashboard` |
| `DRIVER` ouvre `/reviews/inbox` | Page accessible (aucun garde de rôle) : elle affiche les avis publiés du prestataire 3 (`#2003`), mais une tentative de réponse renvoie `403` |
| `/reviews/provider/99` | État vide « Aucun avis publié », note `0.0`, total `0` |
| Supprimer `mecanico.passport.session` du Local Storage puis recharger | Redirection vers `/login` |

## 6. Vérifications API (Swagger)

Ouvrir http://localhost:8085/swagger-ui.html, cliquer sur **Authorize** et coller un token :

```bash
node ms5-session.mjs 3 DRIVER token
```

Ou copier `accessToken` depuis le Local Storage du navigateur.

| Requête | Résultat attendu |
|---|---|
| `GET /api/reviews/me` avec token | `200`, `PageResponse` (`content`, `page`, `size`, `totalElements`) |
| `GET /api/reviews/me` sans token | `401` au format `ApiError` |
| `GET /api/reviews` en `DRIVER` | `403` « Only an administrator can list every review » |
| `GET /api/reviews` en `ADMIN` | `200`, 12 avis |
| `POST /api/reviews` avec `requestId: 2003` (déjà évaluée par le conducteur 3) | `409` |
| `POST /api/reviews` avec `stars: 6` | `400` avec `details.stars` |
| `PUT /api/reviews/{idRejeté}/status` avec `{"status":"PUBLISHED"}` | `409` transition interdite |
| `GET /api/reviews/stats` en `ADMIN` | `200`, compteurs + `averageStars` |
| `GET /api/reviews/provider/5/rating` | `{"providerId":5,"averageStars":4.0,"totalReviews":1}` |

Test rapide du 401 :

```bash
curl.exe -i http://localhost:8085/api/reviews/me
```

> Sous Linux/macOS, remplacer `curl.exe` par `curl`.

## 7. Réinitialiser les données MS5

```bash
docker compose stop review-service
docker compose exec mongodb mongosh --quiet \
  --eval 'db.getSiblingDB("mecanico_review_db").dropDatabase()'
docker compose start review-service
docker compose logs --tail=20 review-service
```

> Ne pas utiliser `docker compose down -v` : cela supprime aussi MySQL, Keycloak et les
> autres volumes de la plateforme.

## 8. Optionnel — simuler l'événement MS2

Le helper est exposé directement sur 8085 (le gateway réserve `/api/internal/**` au service
Users).

```bash
TOKEN=$(node ms5-session.mjs 1 ADMIN token)
curl.exe -i -X POST http://localhost:8085/api/internal/requests/completed \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"requestId":9001,"customerId":3,"providerId":4,"completedAt":"2026-12-03T10:00:00Z"}'
```

Attendu : `202 Accepted`. La demande `#9001` apparaît ensuite dans `/reviews/new` du
conducteur 3. Renvoyer le même corps ne crée pas de doublon (traitement idempotent).

Test RabbitMQ optionnel :

1. Créer un fichier `.env` à partir de `.env.example` si nécessaire, puis y mettre
   `EVENTS_ENABLED=true`.
2. `docker compose --profile ms5 up -d review-service`.
3. Interface RabbitMQ → files `ms5.request-completed` et `ms5.request-completed.dlq`.
4. Exchange `mecanico.events` → **Publish message**, routing key `request.completed`,
   payload `{"requestId":9002,"customerId":3,"providerId":4,"completedAt":"2026-12-03T11:00:00Z"}`.

## 9. Jeu de données de démonstration

| Utilisateur | Mes avis | Demandes éligibles |
|---|---|---|
| ADMIN (1) | #2001 (3★, publié, réponse), #2007 (3★, publié) | #1001 → prestataire 2 |
| FLEET (2) | #2002 (4★, publié, réponse), #2008 (4★, publié) | #1002 → prestataire 3 |
| DRIVER (3) | #2003 (5★, publié, réponse), #2009 (5★, signalé) | #1003 → prestataire 4 |
| DRIVER 2 (4) | #2004 (3★, publié), #2010 (3★, retiré) | #1004 → prestataire 1 |
| PROVIDER (5) | #2005 (4★, publié), #2011 (2★, en attente) | #1005 → prestataire 2 |
| DRIVER (6) | #2006 (5★, publié), #2012 (1★, rejeté) | #1006 → prestataire 3 |

Notes initiales des prestataires :

| Prestataire | Moyenne | Avis publiés |
|---|---:|---:|
| 1 | 3.0 | 2 |
| 2 | 4.0 | 2 |
| 3 | 5.0 | 1 |
| 4 | 3.0 | 1 |
| 5 | 4.0 | 1 |
| 6 | 5.0 | 1 |

## 10. Dépannage

| Symptôme | Piste |
|---|---|
| Appels 401 alors que la connexion réussit | Secret HS256 différent entre Users et MS5 → utiliser la session locale |
| Appels 404 via le gateway | Vérifier Eureka et `/actuator/gateway/routes` sur 8084 |
| Appels 503 | Service ou enregistrement Eureka pas encore prêt |
| Erreur CORS | Utiliser `http://localhost:4200` ou `4201`, pas un autre port |
| Boîte prestataire vide | L'utilisateur connecté n'a pas l'id 5 → session locale avec l'id 5 |
| Compteurs différents du guide | Données déjà modifiées → réinitialiser (§7) |
| Maven utilise Java 17 | Pointer `JAVA_HOME` vers un JDK 21 |
| Seed absent | Collections non vides → réinitialiser (§7) |

## 11. Checklist finale

- [ ] `docker compose ps` sain, health `UP` sur 8085
- [ ] MongoDB : 12 avis, 3 réponses, 18 demandes terminées
- [ ] Les cinq pages se chargent
- [ ] Navigation selon le rôle et `adminGuard` fonctionnels
- [ ] Création d'un avis, mise à jour de la liste éligible
- [ ] Modification d'un avis et recalcul de la note prestataire
- [ ] Retrait logique d'un avis
- [ ] Réponse prestataire créée puis modifiée
- [ ] Signalement visible en modération puis restauration
- [ ] Transitions `PENDING → PUBLISHED`, `PUBLISHED → REMOVED → PUBLISHED`, `REJECTED` terminal
- [ ] Codes `400/401/403/404/409` au format `ApiError`
- [ ] Optionnel : événement MS2 simulé, traité une seule fois

> Le **forum général** ajouté à MS5 possède son propre parcours de validation :
> [`Documentation/testing-forum.md`](testing-forum.md).

---

## Annexe A — Générateur de session locale

À enregistrer sous `ms5-session.mjs`, dans le dossier courant ou `$env:TEMP` (Windows).
Usage : `node ms5-session.mjs <userId> <role> [token]`.

```js
import { createHmac } from 'node:crypto';

const id = Number(process.argv[2] ?? 1);
const role = (process.argv[3] ?? 'ADMIN').toUpperCase();
const secret = process.env.JWT_SECRET ?? 'mecanico-dev-secret-key-change-me-please-0123456789-abcdef';
const email = `demo${id}@mecanico.tn`;
const name = `Demo ${role}`;
const now = Math.floor(Date.now() / 1000);
const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const header = b64({ alg: 'HS256', typ: 'JWT' });
const payload = b64({ sub: String(id), email, role, name, iat: now, exp: now + 86400 });
const token = `${header}.${payload}.${createHmac('sha256', secret)
  .update(`${header}.${payload}`)
  .digest('base64url')}`;
const session = {
  accessToken: token,
  refreshToken: 'dev',
  expiresAt: Date.now() + 86_400_000,
  user: {
    id,
    email,
    firstName: 'Demo',
    lastName: role,
    fullName: name,
    role,
    status: 'ACTIVE',
  },
};

if (process.argv[4] === 'token') {
  console.log(token);
} else {
  console.log(
    `localStorage.setItem('mecanico.passport.session', ${JSON.stringify(JSON.stringify(session))}); location.href = '/reviews/mine';`,
  );
}
```

> Outil de démonstration uniquement. Le secret par défaut est public et ne doit jamais
> protéger un environnement réel.
