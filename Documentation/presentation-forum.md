# Présentation - MS5 Forum général

> Module AWD - Architecture Web Distribuée - 2026-2027
>
> Support de présentation et scénario de démonstration du forum général ajouté au
> microservice MS5 Review & Rating.

## 1. Pitch en 30 secondes

> « MS5 gérait les avis après une prestation. Nous y avons ajouté un forum général pour les
> échanges qui ne rentrent pas dans un avis : questions d'entretien, diagnostics, retours
> d'atelier et bons plans. Le forum réutilise l'authentification JWT, la gateway, MongoDB et
> le portail Angular déjà en place. Il ajoute des catégories, des sujets, des réponses, des
> permissions auteur/administrateur et une modération complète, sans nouveau microservice ni
> nouvelle base. »

## 2. Ce qui a été livré

| Livrable | Contenu |
|---|---|
| Backend | Package `com.mecanico.review.forum` : domaine, repositories, DTO, service, contrôleurs, seeder |
| API | `/api/forum/**` pour les utilisateurs, `/api/forum/admin/**` pour les ADMIN |
| Base | Collections `forum_categories`, `forum_threads`, `forum_posts` dans `mecanico_review_db` |
| Frontend | Quatre pages Angular en français : liste, création, détail, modération |
| Sécurité | JWT partagé, contrôle auteur/ADMIN, contenu masqué en `404` pour les non-admins |
| Modération | Verrouiller, rouvrir, masquer, restaurer, supprimer logiquement |
| Données | 4 catégories, 5 sujets, 15 réponses de démonstration |
| Tests | 49 tests backend, dont 16 tests `ForumServiceTest` et 5 tests de transitions |
| Documentation | Architecture, guide de test, diagrammes de classes et de séquence |

## 3. Démonstration en 8 minutes

### Préparation (avant la soutenance)

```powershell
docker compose --profile ms5 up -d --build
docker compose ps
cd Frontend
npm start -- --port 4201
```

Vérifier que le forum est prêt :

```powershell
docker compose exec -T mongodb mongosh mecanico_review_db --quiet --eval "printjson({categories: db.forum_categories.countDocuments(), threads: db.forum_threads.countDocuments(), posts: db.forum_posts.countDocuments()})"
```

Attendu : `{ "categories": 4, "threads": 5, "posts": 15 }`.

Ouvrir **http://localhost:4201**. Sans service Users, injecter une session locale
(`Documentation/testing-ms5.md`, annexe A) :

```powershell
node ms5-session.mjs 3 DRIVER   # conducteur auteur
node ms5-session.mjs 1 ADMIN    # administrateur
```

### Étape 1 - Montrer la liste (1 min)

1. Se connecter en **DRIVER** (identifiant 3).
2. Ouvrir **Forum** dans la navigation.
3. Montrer :
   - les 4 catégories et le filtre par catégorie ;
   - les 4 sujets visibles ;
   - le badge **Verrouillé** sur « Voyant moteur allumé après un plein » ;
   - le compteur de réponses et la dernière activité.

Message à dire : *« La liste ne montre que les statuts OPEN et LOCKED. Le sujet HIDDEN du jeu
de données n'apparaît pas : c'est une règle serveur, pas un simple filtre d'affichage. »*

### Étape 2 - Créer un sujet et répondre (2 min)

1. Cliquer sur **Nouveau sujet**.
2. Catégorie **Général**, titre `Démonstration forum`, message
   `Question de démonstration pour la soutenance.`
3. Publier : redirection vers le détail, badge **Ouvert**, compteur à 0.
4. Publier une réponse `Merci pour ce retour.` : le compteur passe à 1.

Message à dire : *« L'auteur et le nom affiché viennent du JWT, pas du corps de la requête.
Un utilisateur ne peut pas publier au nom de quelqu'un d'autre. »*

### Étape 3 - Modifier et supprimer son contenu (1 min)

1. Cliquer sur **Modifier** le sujet, changer le titre, enregistrer.
2. Cliquer sur **Supprimer** la réponse, confirmer : le compteur diminue.
3. Ne pas supprimer le sujet tout de suite : il servira à la modération.

Message à dire : *« La suppression est logique : le document reste en base avec le statut
DELETED. L'administrateur peut encore le retrouver, mais il disparaît des listes publiques. »*

### Étape 4 - Verrouiller un sujet (1 min)

1. Se reconnecter en **ADMIN** (identifiant 1).
2. Ouvrir **Forum moderation**.
3. Sur le sujet de démonstration, cliquer sur **Verrouiller**, confirmer.
4. Rouvrir le sujet : le formulaire de réponse est remplacé par le message de verrouillage.
5. En DRIVER, tenter une réponse via l'API : `409`.

Message à dire : *« Le verrouillage est une transition d'état contrôlée côté serveur. Le
frontend masque le formulaire, mais l'API refuse quand même la réponse. »*

### Étape 5 - Masquer, restaurer et modérer une réponse (2 min)

1. En ADMIN, **Masquer** le sujet de démonstration.
2. En DRIVER, la liste ne le contient plus ; ouvrir son URL directe renvoie **Sujet introuvable**.
3. En ADMIN, le sujet reste visible dans le filtre **Masqués**, avec un bandeau explicatif.
4. Cliquer sur **Rouvrir** : le sujet réapparaît publiquement.
5. Ouvrir « Quel outil pour lire les codes défaut ? » : la réponse masquée du jeu de données
   porte le badge **Masquée**. Cliquer sur **Restaurer** : le compteur augmente de 1.
6. Cliquer sur **Masquer** : le compteur diminue de 1.

Message à dire : *« Masquer n'est pas supprimer. Les transitions sont explicites et le
compteur de réponses ne compte que les réponses VISIBLE. »*

### Étape 6 - Preuve des permissions (1 min)

```powershell
$driver4 = node ms5-session.mjs 4 DRIVER token
$driver3 = node ms5-session.mjs 3 DRIVER token
$threads = Invoke-RestMethod -Uri "http://localhost:8084/api/forum/threads?size=50" -Headers @{ Authorization = "Bearer $driver3" }
$target = $threads.content | Where-Object { $_.title -like 'Démonstration forum*' } | Select-Object -First 1

try {
  Invoke-RestMethod -Method Put -Uri "http://localhost:8084/api/forum/threads/$($target.id)" `
    -Headers @{ Authorization = "Bearer $driver4" } `
    -ContentType "application/json" `
    -Body (@{ title = "Tentative"; body = "Non autorisé" } | ConvertTo-Json)
  "ERREUR : modification acceptée"
} catch { "HTTP attendu 403 : $($_.Exception.Response.StatusCode.value__)" }
```

Attendu : `403`. Faire de même sans token : `401`. Avec un token DRIVER sur
`/api/forum/admin/threads` : `403`.

## 4. Architecture - ce qu'il faut expliquer

```mermaid
flowchart LR
    U[Utilisateur] --> P[Portail Angular :4201]
    P -->|JWT| G[API Gateway :8084]
    G --> MS5[Review service :8085]
    MS5 --> M[(MongoDB<br/>mecanico_review_db)]
    M --> C[forum_categories]
    M --> T[forum_threads]
    M --> R[forum_posts]
```

### Pourquoi dans MS5 et pas un nouveau service ?

- Le JWT, la gateway, Eureka, MongoDB et le portail existent déjà.
- Un nouveau service aurait ajouté un conteneur, un port, une base, une route, un healthcheck
  et de la documentation pour un domaine encore petit.
- Le code est isolé dans `com.mecanico.review.forum` et les collections sont préfixées
  `forum_*` : une extraction future reste possible sans réécrire le domaine.

### Pourquoi MongoDB ?

- Les sujets et réponses sont des documents simples, lus par liste et par fil.
- Les index composés `(categoryId, status, lastActivityAt)` et `(status, lastActivityAt)`
  couvrent les tris de la page d'accueil.
- MS5 utilise déjà MongoDB ; le forum partage la même base et la même configuration.

### Modèle de domaine

- `ForumCategory` : catégories fixes, ordonnées par `position`.
- `ForumThread` : sujet, auteur, statut, `replyCount`, `lastActivityAt`.
- `ForumPost` : réponse rattachée à un sujet, statut `VISIBLE/HIDDEN/DELETED`.
- `authorName` est dénormalisé pour éviter un appel synchrone au service Users à chaque
  affichage ; `authorId` reste la référence d'autorité.

### Machines à états

Sujet :

```text
OPEN ↔ LOCKED, OPEN/LOCKED/HIDDEN → HIDDEN, HIDDEN → OPEN/LOCKED, * → DELETED (terminal)
```

Réponse :

```text
VISIBLE ↔ HIDDEN, VISIBLE/HIDDEN → DELETED (terminal)
```

Toute transition non prévue renvoie `409`. Les règles sont dans les enums
`ThreadStatus` et `PostStatus`, testées unitairement.

### Compteur de réponses

`replyCount` est dénormalisé pour éviter un `count()` à chaque affichage. Il est ajusté par
`MongoTemplate.updateFirst` avec `$inc` lors d'une création, d'une suppression ou d'une
modification de visibilité d'une réponse. Le compteur ne compte que les réponses `VISIBLE`.

### Suppression logique

Aucun document n'est réellement supprimé. Un contenu `HIDDEN` ou `DELETED` :

- disparaît des listes publiques ;
- renvoie `404` à un non-admin, même à son auteur ;
- reste consultable et modérable par un ADMIN.

### Sécurité

- Toutes les routes exigent un JWT valide (`401` sinon).
- Un auteur ne peut modifier/supprimer que son propre contenu (`403` sinon).
- Seul un ADMIN peut verrouiller, masquer, restaurer, supprimer ou lister tous les sujets.
- Les contrôles sont refaits côté serveur ; l'interface ne fait que masquer les boutons.

## 5. Questions probables du professeur

| Question | Réponse courte |
|---|---|
| Pourquoi ne pas avoir créé un `forum-service` ? | Le périmètre est petit et MS5 fournit déjà JWT, gateway, Mongo et Angular. Le package et les collections sont isolés pour permettre l'extraction. |
| Comment garantissez-vous l'unicité d'un avis ? | Ce n'est pas le forum : MS5 utilise un index unique sur `requestId` pour les avis. Le forum n'a pas cette contrainte. |
| Que se passe-t-il si deux réponses arrivent en même temps ? | Le compteur utilise `$inc` atomique. Les deux créations sont indépendantes ; le compteur converge. |
| Pourquoi ne pas compter les réponses à la volée ? | Pour éviter un `count()` par sujet dans la liste. Le compromis est un champ dénormalisé à maintenir. |
| Que se passe-t-il si le compteur dérive ? | C'est une limite assumée. Une évolution possible est un job de réconciliation ou une transaction MongoDB. |
| Un auteur peut-il modifier un sujet masqué ? | Non : le sujet renvoie `404` à un non-admin, et le service refuse l'édition d'un contenu non visible. |
| Un ADMIN peut-il tout faire ? | Il peut modérer tous les contenus, mais les transitions restent contrôlées : `DELETED` est terminal et une transition invalide renvoie `409`. |
| Comment le nom de l'auteur est-il affiché sans service Users ? | Le nom est copié dans le document au moment de la publication (`authorName`). L'`authorId` reste la référence. |
| Les réponses sont-elles paginées ? | Oui : `page`, `size`, tri par `createdAt` croissant. Les sujets sont triés par `lastActivityAt` décroissant. |
| Comment tester sans service Users ? | Un script local signe un JWT HS256 avec le secret de développement et injecte la session dans `localStorage`. |
| Quelles sont les limites ? | Pas de recherche, likes, pièces jointes, notifications, signalements ni Q&R prestataire. Elles sont documentées comme évolutions. |

## 6. Limites et évolutions

- Recherche plein texte : index MongoDB sur `title` et `body`, paramètre `q`.
- Signalements : collection `forum_reports` et file ADMIN.
- Notifications : événements RabbitMQ `forum.thread.created` / `forum.post.created`.
- Q&R prestataire : lier un sujet à un `providerId`.
- Extraction : déplacer le package et les collections vers un `forum-service` dédié.

## 7. Checklist avant la soutenance

- [ ] `docker compose ps` : gateway, review-service, MongoDB et Eureka sains.
- [ ] `http://localhost:8085/actuator/health` renvoie `UP`.
- [ ] Swagger montre les tags **Forum** et **Forum moderation**.
- [ ] Le seeder affiche `4 forum categories, 5 threads and 15 replies`.
- [ ] Le portail répond sur `http://localhost:4201`.
- [ ] Une session DRIVER et une session ADMIN sont prêtes.
- [ ] Le scénario de démonstration a été répété une fois.
- [ ] Les données ont été réinitialisées avant la présentation.

## 8. Fichiers à montrer

| Sujet | Fichier |
|---|---|
| Domaine | `Backend/review-service/src/main/java/com/mecanico/review/forum/domain/` |
| Règles métier | `.../forum/service/ForumService.java` |
| API | `.../forum/controller/ForumController.java` et `ForumAdminController.java` |
| Tests | `Backend/review-service/src/test/java/com/mecanico/review/forum/` |
| Frontend | `Frontend/src/app/features/forum/` |
| Architecture | `Documentation/architecture-forum.md` |
| Tests visuels | `Documentation/testing-forum.md` |
| Diagrammes | `Documentation/Diagrams/forum-class-diagram.mmd`, `forum-sequence.mmd` |
