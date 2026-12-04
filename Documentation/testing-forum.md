# Guide de test visuel - MS5 Forum général

> Module AWD - Architecture Web Distribuée - 2026-2027
>
> Ce guide vérifie le forum général de bout en bout : liste, création, réponses, permissions,
> verrouillage, masquage/restauration, suppression logique et codes d'erreur.

## 1. Prérequis

- Docker Desktop démarré (moteur Linux).
- Node.js 22+ et npm 11+.
- JDK 21 uniquement pour lancer le backend hors Docker.
- Le portail Angular sur **http://localhost:4201**.
- Le service Users (8083) est optionnel : utiliser la session locale décrite dans
  `Documentation/testing-ms5.md`, section 4.2.

## 2. Démarrer l'infrastructure

Depuis la racine du dépôt :

```bash
docker compose --profile ms5 up -d --build
docker compose ps
```

Attendre que `api-gateway`, `review-service`, `mongodb`, `eureka-server` et `rabbitmq` soient
sains. Vérifier :

| URL | Résultat attendu |
|---|---|
| http://localhost:8085/actuator/health | `{"status":"UP"}` |
| http://localhost:8084/actuator/health | `{"status":"UP"}` |
| http://localhost:8085/swagger-ui.html | Swagger UI avec les tags `Forum` et `Forum moderation` |
| http://localhost:8761 | `MECANICO-REVIEW-SERVICE` enregistré |

Vérifier le jeu de données forum :

```powershell
docker compose exec -T mongodb mongosh mecanico_review_db --quiet --eval "printjson({categories: db.forum_categories.countDocuments(), threads: db.forum_threads.countDocuments(), posts: db.forum_posts.countDocuments()})"
```

Attendu : `{ "categories": 4, "threads": 5, "posts": 15 }`.

Les sujets visibles publiquement sont uniquement `OPEN` et `LOCKED` :

```powershell
docker compose exec -T mongodb mongosh mecanico_review_db --quiet --eval "printjson(db.forum_threads.find({status: {\$in: ['OPEN','LOCKED']}}, {title: 1, status: 1, replyCount: 1}).toArray())"
```

Attendu : **4 sujets visibles** (3 `OPEN`, 1 `LOCKED`). Le sujet `HIDDEN` n'apparaît pas.

## 3. Démarrer le portail Angular

```bash
cd Frontend
npm install
npm start -- --port 4201
```

Ouvrir **http://localhost:4201**.

> Utiliser uniquement les origines **4200** ou **4201**. La gateway déduplique désormais les
> en-têtes CORS ; si le navigateur affiche encore une erreur CORS après une mise à jour,
> reconstruire `api-gateway` et vider le cache du navigateur.

## 4. Authentification

### 4.1 Connexion réelle (si le service Users tourne)

Mot de passe commun : **`Password123!`**.

| Email | Rôle | Identifiant de démonstration |
|---|---|---|
| `admin@mecanico.tn` | `ADMIN` | 1 |
| `fleet@mecanico.tn` | `FLEET_MANAGER` | 2 |
| `driver@mecanico.tn` | `DRIVER` | 3 |
| `driver2@mecanico.tn` | `DRIVER` | 4 |
| `provider@mecanico.tn` | `PROVIDER` | 5 |
| `pending@mecanico.tn` | `DRIVER` en attente | 6 |

### 4.2 Session locale sans service Users

Depuis la racine du dépôt, avec le script `ms5-session.mjs` de l'annexe A de
`testing-ms5.md` :

```powershell
node ms5-session.mjs 3 DRIVER
node ms5-session.mjs 1 ADMIN
node ms5-session.mjs 4 DRIVER
```

Copier la ligne `localStorage.setItem(...)` dans la console DevTools de
`http://localhost:4201`, puis recharger la page. Le shell doit afficher le nom et le rôle.

## 5. Scénario 1 - Consulter le forum (conducteur)

1. Se connecter avec l'identifiant **3** (`DRIVER`).
2. Ouvrir **http://localhost:4201/forum**.
3. Vérifier :
   - le titre **Forum** et le bouton **Nouveau sujet** ;
   - les filtres **Toutes**, **Général**, **Entretien & réparations**, **Pannes & dépannage**,
     **Conseils & bons plans** ;
   - **4 sujets** affichés ;
   - le sujet **Voyant moteur allumé après un plein** porte le badge **Verrouillé** ;
   - la navigation latérale contient **Forum**.

## 6. Scénario 2 - Créer un sujet

1. Cliquer sur **Nouveau sujet**.
2. Choisir **Général**.
3. Titre : `Essai forum - ma première question`.
4. Message : `Bonjour, je souhaite vérifier le bon fonctionnement du forum. Merci pour vos retours.`
5. Cliquer sur **Publier le sujet**.

Attendu :

- redirection vers `/forum/{id}` ;
- titre et message affichés ;
- badge **Ouvert** ;
- compteur **0 réponse** ;
- toast **Sujet publié**.

## 7. Scénario 3 - Répondre à un sujet

1. Sur le sujet créé, saisir dans **Votre réponse** :
   `Ceci est une réponse de test.`
2. Cliquer sur **Publier la réponse**.

Attendu :

- la réponse apparaît sous le sujet ;
- le compteur passe à **1 réponse** ;
- le bloc **Répondre** reste disponible ;
- toast **Réponse publiée**.

## 8. Scénario 4 - Modifier son propre contenu

1. Sur le sujet, cliquer sur **Modifier**.
2. Changer le titre en `Essai forum - titre modifié`.
3. Enregistrer.

Attendu : toast **Sujet mis à jour**, nouveau titre affiché.

4. Sur la réponse, cliquer sur **Modifier**, changer le texte, enregistrer.

Attendu : toast **Réponse mise à jour**, nouveau texte affiché.

## 9. Scénario 5 - Vérifier les permissions

### 9.1 Un autre conducteur ne peut pas modifier le sujet

Avec un token **DRIVER id 4** :

```powershell
$driver4 = node ms5-session.mjs 4 DRIVER token
$driver3 = node ms5-session.mjs 3 DRIVER token

$threads = Invoke-RestMethod -Uri "http://localhost:8084/api/forum/threads?size=50" -Headers @{ Authorization = "Bearer $driver3" }
$target = $threads.content | Where-Object { $_.title -like 'Essai forum*' } | Select-Object -First 1

try {
  Invoke-RestMethod -Method Put -Uri "http://localhost:8084/api/forum/threads/$($target.id)" `
    -Headers @{ Authorization = "Bearer $driver4" } `
    -ContentType "application/json" `
    -Body (@{ title = "Tentative non autorisée"; body = "Contenu non autorisé" } | ConvertTo-Json)
  "ERREUR : la modification a été acceptée"
} catch {
  "HTTP attendu 403 : $($_.Exception.Response.StatusCode.value__)"
}
```

Attendu : `HTTP attendu 403 : 403`.

### 9.2 Un conducteur ne peut pas accéder à la modération

```powershell
try {
  Invoke-RestMethod -Uri "http://localhost:8084/api/forum/admin/threads" -Headers @{ Authorization = "Bearer $driver3" }
  "ERREUR : la liste ADMIN a été acceptée"
} catch {
  "HTTP attendu 403 : $($_.Exception.Response.StatusCode.value__)"
}
```

Attendu : `403`.

### 9.3 Sans token

```powershell
try {
  Invoke-RestMethod -Uri "http://localhost:8084/api/forum/threads"
  "ERREUR : l'accès anonyme a été accepté"
} catch {
  "HTTP attendu 401 : $($_.Exception.Response.StatusCode.value__)"
}
```

Attendu : `401`.

## 10. Scénario 6 - Verrouiller un sujet

1. Se connecter avec l'identifiant **1** (`ADMIN`).
2. Ouvrir **Forum moderation** dans la navigation latérale.
3. Sur le sujet **Bienvenue sur le forum Mecanico**, cliquer sur **Verrouiller**.

Attendu :

- badge **Verrouillé** dans la liste de modération ;
- toast **Sujet verrouillé** ;
- sur `/forum`, le sujet reste visible avec le badge **Verrouillé** ;
- dans le détail, le formulaire de réponse est remplacé par le message
  **Ce sujet est verrouillé : les nouvelles réponses sont désactivées.**

4. Avec un token conducteur, tenter une réponse :

```powershell
$admin = node ms5-session.mjs 1 ADMIN token
$driver = node ms5-session.mjs 3 DRIVER token
$threads = Invoke-RestMethod -Uri "http://localhost:8084/api/forum/threads?size=50" -Headers @{ Authorization = "Bearer $driver" }
$locked = $threads.content | Where-Object { $_.status -eq 'LOCKED' } | Select-Object -First 1

try {
  Invoke-RestMethod -Method Post -Uri "http://localhost:8084/api/forum/threads/$($locked.id)/posts" `
    -Headers @{ Authorization = "Bearer $driver" } `
    -ContentType "application/json" `
    -Body (@{ body = "Réponse interdite" } | ConvertTo-Json)
  "ERREUR : la réponse a été acceptée"
} catch {
  "HTTP attendu 409 : $($_.Exception.Response.StatusCode.value__)"
}
```

Attendu : `409`.

5. Toujours en ADMIN, cliquer sur **Rouvrir** pour restaurer le statut `OPEN`.

## 11. Scénario 7 - Masquer et restaurer un sujet

1. En ADMIN, dans **Forum moderation**, cliquer sur **Masquer** sur un sujet ouvert.
2. Attendu : badge **Masqué**, toast **Sujet masqué**.
3. Se reconnecter en conducteur et ouvrir `/forum` : le sujet ne doit plus apparaître.
4. Ouvrir directement `/forum/{id}` avec le token conducteur : la page affiche
   **Sujet introuvable** ou une erreur `404`.
5. En ADMIN, ouvrir le sujet depuis la modération : il reste consultable avec le message
   **Ce sujet est masqué et n'est visible que par les administrateurs.**
6. Cliquer sur **Rouvrir** : le sujet réapparaît dans la liste publique.

## 12. Scénario 8 - Modérer une réponse

1. En ADMIN, ouvrir le sujet **Quel outil pour lire les codes défaut ?**.
2. La réponse masquée **Lien promotionnel supprimé par la modération.** porte le badge
   **Masquée**.
3. Cliquer sur **Restaurer** : la réponse devient **Visible** et le compteur de réponses
   augmente de 1.
4. Cliquer de nouveau sur **Masquer** : la réponse repasse **Masquée** et le compteur diminue
   de 1.

Attendu : le compteur `replyCount` reste cohérent avec le nombre de réponses visibles.

## 13. Scénario 9 - Supprimer son contenu

1. En conducteur, ouvrir le sujet `Essai forum - titre modifié`.
2. Cliquer sur **Supprimer** sur la réponse, confirmer.
3. Attendu : toast **Réponse supprimée**, compteur décrémenté.
4. Cliquer sur **Supprimer** sur le sujet, confirmer.
5. Attendu : redirection vers `/forum`, toast **Sujet supprimé**, le sujet disparaît de la
   liste publique.
6. En ADMIN, dans **Forum moderation**, filtrer sur **Supprimés** : le sujet reste visible
   avec le badge **Supprimé** (suppression logique).

## 14. Scénario 10 - Validation et erreurs

| Test | Requête | Attendu |
|---|---|---|
| Titre trop court | `POST /api/forum/threads` avec `title: "ab"` | `400` |
| Catégorie inconnue | `POST /api/forum/threads` avec `categoryId: "inconnu"` | `404` |
| Réponse vide | `POST /api/forum/threads/{id}/posts` avec `body: ""` | `400` |
| Sujet inexistant | `GET /api/forum/threads/inconnu` | `404` |
| Transition invalide | ADMIN `PUT /admin/threads/{id}/status` avec `status: "OPEN"` sur un sujet déjà `OPEN` | `409` |
| Accès ADMIN par un conducteur | `GET /api/forum/admin/threads` | `403` |
| Requête sans JWT | `GET /api/forum/threads` | `401` |

Exemple PowerShell pour une transition invalide :

```powershell
$admin = node ms5-session.mjs 1 ADMIN token
$list = Invoke-RestMethod -Uri "http://localhost:8084/api/forum/admin/threads?status=OPEN&size=1" -Headers @{ Authorization = "Bearer $admin" }
$id = $list.content[0].id

try {
  Invoke-RestMethod -Method Put -Uri "http://localhost:8084/api/forum/admin/threads/$id/status" `
    -Headers @{ Authorization = "Bearer $admin" } `
    -ContentType "application/json" `
    -Body (@{ status = "OPEN" } | ConvertTo-Json)
  "ERREUR : la transition a été acceptée"
} catch {
  "HTTP attendu 409 : $($_.Exception.Response.StatusCode.value__)"
}
```

## 15. Réinitialiser les données de démonstration

Pour retrouver exactement 4 catégories, 5 sujets et 15 réponses :

```powershell
docker compose stop review-service
docker compose exec -T mongodb mongosh mecanico_review_db --quiet --eval "db.forum_posts.drop(); db.forum_threads.drop(); db.forum_categories.drop();"
docker compose start review-service
```

Le seeder recrée les données au démarrage. Ne pas utiliser `docker compose down -v`.

Vérifier les logs :

```powershell
docker compose logs --tail=30 review-service
```

Attendu : `Demo seed: 4 forum categories, 5 threads and 15 replies registered`.

## 16. Dépannage

| Symptôme | Cause probable | Correction |
|---|---|---|
| `Le serveur est injoignable` | Gateway arrêtée ou CORS | Vérifier `http://localhost:8084/actuator/health` ; reconstruire `api-gateway` |
| Erreur CORS `Access-Control-Allow-Origin` multiple | Ancienne image du gateway | `docker compose up -d --build api-gateway` |
| `401 Authentication required` | Token absent ou expiré | Réinjecter la session et recharger |
| `403 Administrator role required` | Mauvais token | Utiliser l'identifiant 1 (`ADMIN`) |
| `404 Thread not found` | Sujet masqué/supprimé ou identifiant erroné | Tester avec un token ADMIN |
| `409 This thread is locked` | Sujet verrouillé | Le rouvrir en ADMIN |
| Liste vide | Collections supprimées ou seeder désactivé | Vérifier `SEED_DEMO_DATA=true`, redémarrer MS5 |
| `503` sur `/api/users/me` ou `/api/dashboard/summary` | Services MS1/MS3 absents | Sans impact sur le forum ; utiliser la session locale |

## 17. Critères d'acceptation

- [ ] 4 catégories et 4 sujets visibles pour un conducteur.
- [ ] Création d'un sujet et redirection vers son détail.
- [ ] Réponse publiée, compteur incrémenté.
- [ ] Modification de son propre sujet et de sa propre réponse.
- [ ] `403` pour la modification du contenu d'un autre utilisateur.
- [ ] `409` pour une réponse sur un sujet verrouillé.
- [ ] Sujet masqué absent de la liste publique et `404` pour un non-admin.
- [ ] Restauration d'un sujet masqué par un ADMIN.
- [ ] Masquage/restauration d'une réponse avec compteur cohérent.
- [ ] Suppression logique visible dans le filtre ADMIN **Supprimés**.
- [ ] `400`, `401`, `403`, `404`, `409` vérifiés.
