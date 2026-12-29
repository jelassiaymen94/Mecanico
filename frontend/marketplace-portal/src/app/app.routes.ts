import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Mecanico · Plateforme Automobile',
    loadComponent: () =>
      import('./features/home/home-page.component').then(
        (module) => module.HomePageComponent,
      ),
  },
  {
    path: 'marketplace',
    loadChildren: () =>
      import('./features/marketplace/marketplace.routes').then(
        (module) => module.MARKETPLACE_ROUTES,
      ),
  },
  {
    path: 'dispatch',
    title: 'Dépannage & suivi · Mecanico',
    loadComponent: () =>
      import('./features/dispatch/pages/dispatch-page/dispatch-page.component').then(
        (module) => module.DispatchPageComponent,
      ),
  },
  {
    path: 'garage',
    title: 'Mon Garage & Passeport · Mecanico',
    loadComponent: () =>
      import('./features/garage/garage-page.component').then(
        (module) => module.GaragePageComponent,
      ),
  },
  {
    path: 'billing',
    title: 'Facturation & Paiements · Mecanico',
    loadComponent: () =>
      import('./features/billing/billing-page.component').then(
        (module) => module.BillingPageComponent,
      ),
  },
  {
    path: 'providers',
    title: 'Garages & Prestataires · Mecanico',
    loadComponent: () =>
      import('./features/providers/providers-page.component').then(
        (module) => module.ProvidersPageComponent,
      ),
  },
  {
    path: 'requests',
    title: 'Demandes d’intervention · Mecanico',
    loadComponent: () =>
      import('./features/requests/requests-page.component').then(
        (module) => module.RequestsPageComponent,
      ),
  },
  {
    path: 'reviews',
    title: 'Avis & Évaluations · Mecanico',
    loadComponent: () =>
      import('./features/reviews/reviews-page.component').then(
        (module) => module.ReviewsPageComponent,
      ),
  },
  {
    path: 'messages',
    title: 'Messages - Mecanico',
    loadComponent: () =>
      import('./features/messages/messages-page.component').then(
        (module) => module.MessagesPageComponent,
      ),
  },
  {
    path: 'profile',
    title: 'Mon Profil · Mecanico',
    loadComponent: () =>
      import('./features/profile/profile-page.component').then(
        (module) => module.ProfilePageComponent,
      ),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
