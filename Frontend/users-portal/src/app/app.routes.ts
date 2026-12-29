import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { adminGuard } from './core/admin.guard';
import { guestGuard } from './core/guest.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/login/login').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/register/register').then((m) => m.RegisterComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'profile' },
      {
        path: 'dashboard',
        canActivate: [adminGuard],
        loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.DashboardComponent),
      },
      {
        path: 'profile',
        loadComponent: () => import('./pages/profile/profile').then((m) => m.ProfileComponent),
      },
      {
        path: 'addresses',
        loadComponent: () => import('./pages/addresses/addresses').then((m) => m.AddressesComponent),
      },
      {
        path: 'my-billing',
        loadComponent: () => import('./pages/my-billing/my-billing').then((m) => m.MyBillingComponent),
      },
      {
        path: 'admin/users',
        canActivate: [adminGuard],
        loadComponent: () => import('./pages/admin-users/admin-users').then((m) => m.AdminUsersComponent),
      },
      {
        path: 'admin/providers',
        canActivate: [adminGuard],
        loadComponent: () => import('./pages/admin-providers/admin-providers').then((m) => m.AdminProvidersComponent),
      },
      {
        path: 'admin/billing',
        canActivate: [adminGuard],
        loadComponent: () => import('./pages/admin-billing/admin-billing').then((m) => m.AdminBillingComponent),
      },
      {
        path: 'admin/vehicles',
        canActivate: [adminGuard],
        loadComponent: () => import('./pages/admin-vehicles/admin-vehicles').then((m) => m.AdminVehiclesComponent),
      },
      {
        path: 'admin/marketplace',
        canActivate: [adminGuard],
        loadComponent: () => import('./pages/admin-marketplace/admin-marketplace').then((m) => m.AdminMarketplaceComponent),
      },
      {
        path: 'admin/requests',
        canActivate: [adminGuard],
        loadComponent: () => import('./pages/admin-requests/admin-requests').then((m) => m.AdminRequestsComponent),
      },
      {
        path: 'admin/reviews',
        canActivate: [adminGuard],
        loadComponent: () => import('./pages/admin-reviews/admin-reviews').then((m) => m.AdminReviewsComponent),
      },
    ],
  },
  { path: '**', redirectTo: 'profile' },
];
