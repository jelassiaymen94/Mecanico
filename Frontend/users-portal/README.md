# Users Portal (Angular)

Portail Angular du microservice **Users** de Mecanico : connexion, inscription, profil,
adresses et administration des comptes.

- **Angular 21** standalone · signals · zoneless
- Bootstrap 5 + Bootstrap Icons, identité visuelle bleu/indigo
- Port de développement : **4200**
- API : `http://localhost:8083/api`

## Prérequis

- Node.js 22+ / npm 11+
- Users service démarré sur **8083**

## Configuration

`src/environments/environment.ts` :

```ts
export const environment = {
  apiBaseUrl: 'http://localhost:8083/api',
  appName: 'Mecanico Users',
};
```

## Lancement

```bash
npm install
npm start -- --port 4200
```

Ouvrir http://localhost:4200.

Build :

```bash
npm run build
```

Artefacts : `dist/user-portal/`.

## Pages

| Route | Accès | Description |
|---|---|---|
| `/login` | Public | Connexion + comptes de démonstration |
| `/register` | Public | Inscription d'un conducteur |
| `/dashboard` | Authentifié | Vue d'ensemble du compte, rôle et accès |
| `/profile` | Authentifié | Profil et changement de mot de passe |
| `/addresses` | Authentifié | CRUD des adresses, adresse par défaut |
| `/admin/users` | `ADMIN` | Liste, filtres, statistiques, création, rôle, statut, suppression |

## Structure

```
src/app/
├── core/                  # auth, interceptor, modèles, toast, gardes
│   └── admin.guard.ts
├── layout/shell.*         # sidebar bleue + topbar
├── pages/
│   ├── login/
│   ├── register/
│   ├── dashboard/
│   ├── profile/
│   ├── addresses/
│   └── admin-users/
├── shared/toast-container.component.ts
├── app.routes.ts
└── styles.scss            # design system indigo
```

## Authentification

- Session stockée dans `localStorage` sous `mecanico.users.session`.
- `authInterceptor` ajoute le Bearer token à chaque requête.
- Refresh token géré par `AuthService` (rotation).
- `authGuard` protège les routes privées ; `adminGuard` protège `/admin/users`.
- Une réponse 401 nettoie la session et redirige vers `/login`.

## Comptes de démonstration

Mot de passe : **`Password123!`**

| Email | Rôle |
|---|---|
| `admin@mecanico.tn` | ADMIN |
| `fleet@mecanico.tn` | FLEET_MANAGER |
| `driver@mecanico.tn` | DRIVER |
| `driver2@mecanico.tn` | DRIVER |
| `provider@mecanico.tn` | PROVIDER |
| `pending@mecanico.tn` | DRIVER (PENDING — connexion refusée) |

## Notes

- Le portail ne gère pas les véhicules : ceux-ci sont dans le portail
  [Vehicle Passport](../../Mecanico/Frontend/README.md) sur le port 4201.
- Le même compte et le même JWT sont utilisés par les deux portails.
- Les composants sont standalone et chargés en lazy-loading par route.
