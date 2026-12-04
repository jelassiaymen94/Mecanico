# Architecture Mecanico - MS5 Forum général

> Module AWD - Architecture Web Distribuée - 2026-2027
>
> Ce document décrit l'extension **forum général** ajoutée au microservice MS5
> Review & Rating. Le forum réutilise l'authentification, la base MongoDB, la gateway et le
> portail Angular déjà livrés pour les avis.

## 1. Contexte

MS5 couvre initialement les avis et notes des prestataires. Les utilisateurs ont également
besoin d'un espace d'échange durable pour poser des questions, partager des retours d'atelier
et discuter des pannes ou de l'entretien, au-delà d'un avis ponctuel.

Le forum est volontairement **généraliste** : il n'est pas rattaché à une demande, à un avis
ou à un prestataire particulier. Cette séparation garde le domaine simple et évite de coupler
le forum au cycle de vie des avis.

## 2. Périmètre

### Inclus

- Catégories fixes, alimentées par un seeder.
- Création, consultation, modification et suppression logique de sujets.
- Réponses paginées, une réponse par message.
- Modification et suppression de son propre contenu.
- Modération ADMIN : verrouiller, rouvrir, masquer, restaurer, supprimer.
- Compteur de réponses et dernière activité dénormalisés pour la liste.
- Interface Angular en français, avec navigation selon le rôle.

### Exclu de la V1

- Recherche plein texte.
- Épinglage de sujets.
- Likes, réactions et réponses acceptées.
- Pièces jointes et images.
- Notifications e-mail ou temps réel.
- Signalement par les utilisateurs et file de signalements.
- Questions/réponses liées à un prestataire ou à un avis.

Ces exclusions sont documentées comme évolutions possibles, pas comme des oublis.

## 3. Choix d'architecture

Le forum est implémenté dans **le même service MS5** (`review-service`) et non dans un nouveau
microservice. Ce choix est assumé pour le périmètre du module :

| Critère | Extension de MS5 | Nouveau `forum-service` |
|---|---|---|
| Authentification JWT | Déjà en place | À recréer ou à partager |
| Base de données | `mecanico_review_db` | Nouvelle base et nouveau conteneur |
| Gateway / Eureka | Route et découverte existantes | Nouvelle route et nouvel enregistrement |
| Déploiement | Aucun conteneur supplémentaire | Compose, ports, healthchecks, docs |
| Frontière de domaine | Package `forum` isolé | Frontière physique |

Le code du forum est regroupé dans `com.mecanico.review.forum`, avec ses propres collections
préfixées `forum_*`. Cette frontière de package rend une extraction future vers un
`forum-service` réaliste : il suffirait de déplacer le package, les collections et la route.

## 4. Vue d'ensemble

```mermaid
flowchart LR
    U[Conducteur / Prestataire / Admin] --> P[Portail Angular :4201]
    P -->|REST /api/forum JWT| G[API Gateway :8084]
    G --> MS5[Review service :8085]
    MS5 --> MDB[(mecanico_review_db)]
    MDB --> C[(forum_categories)]
    MDB --> T[(forum_threads)]
    MDB --> R[(forum_posts)]
```

Le portail appelle uniquement la gateway. MS5 valide le JWT HS256 partagé, puis applique les
règles d'auteur et de rôle. Aucun appel à MS1, MS2 ou MS4 n'est nécessaire pour le forum.

## 5. Modèle de domaine

Diagramme de classes : `Documentation/Diagrams/forum-class-diagram.mmd`.

```mermaid
classDiagram
    class ForumCategory {
      String id
      String slug
      String name
      String description
      Integer position
    }

    class ForumThread {
      String id
      String categoryId
      Long authorId
      String authorName
      String title
      String body
      ThreadStatus status
      int replyCount
      Instant lastActivityAt
      Instant createdAt
      Instant updatedAt
    }

    class ForumPost {
      String id
      String threadId
      Long authorId
      String authorName
      String body
      PostStatus status
      Instant createdAt
      Instant updatedAt
    }

    class ThreadStatus {
      <<enumeration>>
      OPEN
      LOCKED
      HIDDEN
      DELETED
    }

    class PostStatus {
      <<enumeration>>
      VISIBLE
      HIDDEN
      DELETED
    }

    ForumCategory "1" --> "*" ForumThread : catégorise
    ForumThread "1" --> "*" ForumPost : contient
    ForumThread --> ThreadStatus
    ForumPost --> PostStatus
```

`authorName` est une copie du nom au moment de la publication. Elle évite un appel synchrone
au service Users pour afficher le forum. Le `authorId` reste la référence d'autorité pour les
contrôles de propriété.

## 6. Stockage MongoDB

| Collection | Rôle | Index principaux |
|---|---|---|
| `forum_categories` | Catégories fixes | `slug` unique, tri par `position` |
| `forum_threads` | Sujets | `(categoryId, status, lastActivityAt)`, `(status, lastActivityAt)`, `authorId` |
| `forum_posts` | Réponses | `(threadId, createdAt)`, `authorId` |

Règles structurelles :

- `replyCount` compte uniquement les réponses `VISIBLE` et est maintenu par incrément/décrément
  atomique via `MongoTemplate`.
- `lastActivityAt` est mis à jour lors d'une réponse, d'une modification de sujet ou d'une
  opération de modération sur une réponse.
- Les suppressions sont **logiques** : les documents restent en base avec le statut
  `DELETED`. Un administrateur peut encore consulter un sujet supprimé, mais il n'est plus
  visible publiquement.
- Aucune transaction multi-documents n'est utilisée : le compteur est dénormalisé et les
  opérations restent indépendantes. C'est acceptable pour un forum de démonstration ; une
  extraction en production demanderait une stratégie de réconciliation.

## 7. API REST

Toutes les routes sont préfixées par `/api/forum` et exigent un JWT valide.

### Routes publiques authentifiées

| Méthode | Chemin | Description |
|---|---|---|
| GET | `/categories` | Lister les catégories |
| GET | `/threads?categoryId=&page=&size=` | Lister les sujets visibles |
| POST | `/threads` | Créer un sujet |
| GET | `/threads/{id}` | Consulter un sujet |
| PUT | `/threads/{id}` | Modifier un sujet (auteur ou ADMIN) |
| DELETE | `/threads/{id}` | Supprimer logiquement un sujet (auteur ou ADMIN) |
| GET | `/threads/{id}/posts?page=&size=` | Lister les réponses |
| POST | `/threads/{id}/posts` | Répondre à un sujet ouvert |
| PUT | `/posts/{id}` | Modifier une réponse (auteur ou ADMIN) |
| DELETE | `/posts/{id}` | Supprimer logiquement une réponse (auteur ou ADMIN) |

### Routes de modération ADMIN

| Méthode | Chemin | Description |
|---|---|---|
| GET | `/admin/threads?status=&categoryId=&page=&size=` | Lister tous les sujets, tous statuts |
| PUT | `/admin/threads/{id}/status` | Changer le statut d'un sujet |
| PUT | `/admin/posts/{id}/status` | Changer le statut d'une réponse |

Les listes renvoient le format `PageResponse` existant :
`content`, `page`, `size`, `totalElements`, `totalPages`, `first`, `last`.

### Codes d'erreur

| Code | Cas |
|---|---|
| `400` | Corps invalide, titre ou message hors bornes |
| `401` | JWT absent, expiré ou invalide |
| `403` | Auteur différent, rôle ADMIN manquant, contenu masqué pour un non-admin |
| `404` | Sujet, réponse ou catégorie introuvable, ou masqué pour un non-admin |
| `409` | Réponse sur sujet verrouillé, transition de statut interdite |

## 8. Sécurité et permissions

Le filtre JWT existant de MS5 est réutilisé. Aucune route du forum n'est anonyme.

| Action | Utilisateur authentifié | Auteur | ADMIN |
|---|---:|---:|---:|
| Lire les catégories et sujets visibles | Oui | Oui | Oui |
| Créer un sujet ou une réponse | Oui | Oui | Oui |
| Modifier/supprimer son propre contenu | Non | Oui | Oui |
| Modifier/supprimer le contenu d'un autre | Non | Non | Oui |
| Voir un sujet masqué ou supprimé | Non | Non | Oui |
| Verrouiller, masquer, restaurer | Non | Non | Oui |
| Lister tous les sujets dans la modération | Non | Non | Oui |

Règles complémentaires :

- Un sujet `HIDDEN` renvoie `404` à un non-admin, même à son auteur.
- Un auteur ne peut pas modifier un contenu déjà masqué par la modération.
- Un sujet `LOCKED` renvoie `409` à toute nouvelle réponse.
- Les contrôles sont toujours refaits côté serveur ; l'interface ne fait que masquer les
  boutons non autorisés.

## 9. Cycle de vie

### Sujet

```mermaid
stateDiagram-v2
    [*] --> OPEN
    OPEN --> LOCKED
    OPEN --> HIDDEN
    OPEN --> DELETED
    LOCKED --> OPEN
    LOCKED --> HIDDEN
    LOCKED --> DELETED
    HIDDEN --> OPEN
    HIDDEN --> LOCKED
    HIDDEN --> DELETED
    DELETED --> [*]
```

- `OPEN` : lecture et nouvelles réponses autorisées.
- `LOCKED` : lecture autorisée, nouvelles réponses refusées (`409`).
- `HIDDEN` : retiré des listes publiques, visible par les ADMIN uniquement.
- `DELETED` : état terminal, visible par les ADMIN uniquement.

### Réponse

```mermaid
stateDiagram-v2
    [*] --> VISIBLE
    VISIBLE --> HIDDEN
    VISIBLE --> DELETED
    HIDDEN --> VISIBLE
    HIDDEN --> DELETED
    DELETED --> [*]
```

Le passage `VISIBLE ↔ HIDDEN` ajuste `replyCount` de `+1` ou `-1`. Le passage vers `DELETED`
décrémente le compteur si la réponse était visible. Toute transition non listée renvoie `409`.

## 10. Frontend Angular

Routes paresseuses sous `/forum` :

| Route | Page | Accès |
|---|---|---|
| `/forum` | Liste des sujets, filtres par catégorie, pagination | Authentifié |
| `/forum/new` | Formulaire de création | Authentifié |
| `/forum/:id` | Détail, réponses, édition, modération | Authentifié |
| `/forum/moderation` | File de modération des sujets | ADMIN |

Fichiers principaux :

- `Frontend/src/app/core/models/forum.model.ts` : types, libellés, transitions, formatage.
- `Frontend/src/app/core/services/forum.service.ts` : appels REST.
- `Frontend/src/app/features/forum/` : routes, quatre pages, styles `fo-`.
- `Frontend/src/styles/_forum.scss` : design local, chargé par `styles.scss`.

La navigation du shell ajoute **Forum** pour tous et **Forum moderation** pour les ADMIN.
Les pages sont en français ; les libellés historiques du shell restent en anglais pour ne pas
casser la cohérence du portail existant.

## 11. Données de démonstration

`ForumDemoSeeder` crée, si les collections sont vides :

- 4 catégories : Général, Entretien & réparations, Pannes & dépannage, Conseils & bons plans.
- 5 sujets : 3 ouverts, 1 verrouillé, 1 masqué.
- 15 réponses, dont 1 masquée pour illustrer la modération des réponses.

Réinitialiser uniquement le forum :

```powershell
docker compose stop review-service
docker compose exec -T mongodb mongosh mecanico_review_db --quiet --eval "db.forum_posts.drop(); db.forum_threads.drop(); db.forum_categories.drop();"
docker compose start review-service
```

Ne pas utiliser `docker compose down -v` : cela supprimerait aussi les volumes MongoDB, MySQL,
RabbitMQ et Keycloak.

## 12. Tests et build

Backend :

```bash
cd Backend/review-service
./mvnw clean verify
```

Sous Windows sans JDK 21 local, exécuter les tests dans l'image Maven 21 :

```powershell
docker run --rm -v "${PWD}:/workspace" -v mecanico-m2:/root/.m2 -w /workspace maven:3.9-eclipse-temurin-21 mvn -B test
```

Résultat attendu : **49 tests découverts, 0 échec, 2 tests Testcontainers ignorés** (Docker
non exposé à l'intérieur du conteneur Maven). Les tests du forum couvrent les transitions de
statut, les permissions auteur/ADMIN, le verrouillage, les suppressions logiques et le compteur
de réponses.

Frontend :

```bash
cd Frontend
npm run build
```

Infrastructure :

```bash
docker compose --profile ms5 up -d --build
```

Scénarios manuels : `Documentation/testing-forum.md`.

## 13. Limites et évolutions

- **Recherche** : ajouter un index texte MongoDB sur `forum_threads.title` et `body`, puis un
  paramètre `q` sur `GET /threads`.
- **Signalements** : ajouter `forum_reports` et une file ADMIN avant suppression définitive.
- **Notifications** : publier `forum.thread.created` / `forum.post.created` sur RabbitMQ.
- **Q&R prestataire** : lier un sujet à `providerId` et réutiliser les contrôles de MS4.
- **Extraction** : déplacer le package `forum`, les collections et la route vers un
  `forum-service` dédié si le domaine grossit.

## 14. Fichiers principaux

```text
Backend/review-service/src/main/java/com/mecanico/review/forum/
├── config/ForumDemoSeeder.java
├── controller/ForumController.java
├── controller/ForumAdminController.java
├── domain/ForumCategory.java
├── domain/ForumThread.java
├── domain/ForumPost.java
├── domain/ThreadStatus.java
├── domain/PostStatus.java
├── dto/...
├── repository/...
└── service/ForumService.java
```

Configuration et livrables :

- `Backend/api-gateway/src/main/resources/application.yml` : route `/api/forum/**`.
- `Database/03_mecanico_review_db.sql` : miroir relationnel `forum_*`.
- `Documentation/Diagrams/forum-class-diagram.mmd` : diagramme de classes.
- `Documentation/Diagrams/forum-sequence.mmd` : séquence de création/réponse.
- `Documentation/testing-forum.md` : guide de test visuel.
- `Documentation/presentation-forum.md` : support de présentation et scénario de démonstration.
