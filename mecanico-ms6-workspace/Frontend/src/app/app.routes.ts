import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./layout/shell').then(m => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'home' },
      {
        path: 'home',
        loadComponent: () => import('./features/home/home.component').then(m => m.HomeComponent)
      },
      {
        path: 'services',
        loadComponent: () => import('./features/services-catalog/services-catalog.component').then(m => m.ServicesCatalogComponent)
      },
      {
        path: 'billing',
        loadChildren: () => import('./features/billing/billing.routes').then(m => m.BILLING_ROUTES)
      },
      {
        path: 'garage',
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
          {
            path: 'dashboard',
            loadComponent: () => import('./features/admin/pages/admin-dashboard/admin-dashboard.component').then(m => m.AdminDashboardComponent)
          },
          {
            path: 'invoices',
            loadComponent: () => import('./features/admin/pages/admin-invoices/admin-invoices.component').then(m => m.AdminInvoicesComponent)
          },
          {
            path: 'quotes',
            loadComponent: () => import('./features/admin/pages/admin-quotes/admin-quotes.component').then(m => m.AdminQuotesComponent)
          },
          {
            path: 'revenues',
            loadComponent: () => import('./features/billing/pages/revenues-page/revenues-page.component').then(m => m.RevenuesPageComponent)
          }
        ]
      }
    ]
  },

  // Legacy route redirects
  { path: 'client/home', redirectTo: 'home', pathMatch: 'full' },
  { path: 'client/services', redirectTo: 'services', pathMatch: 'full' },
  { path: 'client/quotes', redirectTo: 'billing/quotes', pathMatch: 'full' },
  { path: 'client/invoices', redirectTo: 'billing/invoices', pathMatch: 'full' },
  { path: 'admin', redirectTo: 'garage/dashboard', pathMatch: 'full' },
  { path: 'admin/dashboard', redirectTo: 'garage/dashboard', pathMatch: 'full' },
  { path: 'admin/invoices', redirectTo: 'garage/invoices', pathMatch: 'full' },
  { path: 'admin/quotes', redirectTo: 'garage/quotes', pathMatch: 'full' },
  { path: '**', redirectTo: 'home' }
];
