import { Routes } from '@angular/router';
import { adminGuard } from '../../core/admin.guard';

export const REVIEW_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'mine' },
  {
    path: 'mine',
    title: 'Mes avis · Mecanico',
    loadComponent: () =>
      import('./pages/my-reviews/my-reviews.component').then((module) => module.MyReviewsComponent),
  },
  {
    path: 'new',
    title: 'Laisser un avis · Mecanico',
    loadComponent: () =>
      import('./pages/review-form/review-form.component').then(
        (module) => module.ReviewFormComponent,
      ),
  },
  {
    path: 'inbox',
    title: 'Avis reçus · Mecanico',
    loadComponent: () =>
      import('./pages/provider-inbox/provider-inbox.component').then(
        (module) => module.ProviderInboxComponent,
      ),
  },
  {
    path: 'moderation',
    canActivate: [adminGuard],
    title: 'Modération des avis · Mecanico',
    loadComponent: () =>
      import('./pages/admin-moderation/admin-moderation.component').then(
        (module) => module.AdminModerationComponent,
      ),
  },
  {
    path: 'provider/:providerId',
    title: 'Avis prestataire · Mecanico',
    loadComponent: () =>
      import('./pages/provider-reviews/provider-reviews.component').then(
        (module) => module.ProviderReviewsComponent,
      ),
  },
];
