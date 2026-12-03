import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'client/home',
    pathMatch: 'full'
  },

  // Isolated Client Shell (/client/...)
  {
    path: 'client',
    loadComponent: () => import('./layouts/client-shell/client-shell.component').then(m => m.ClientShellComponent),
    children: [
      {
        path: '',
        redirectTo: 'home',
        pathMatch: 'full'
      },
      {
        path: 'home',
        loadComponent: () => import('./features/home/home.component').then(m => m.HomeComponent)
      },
      {
        path: 'services',
        loadComponent: () => import('./features/services-catalog/services-catalog.component').then(m => m.ServicesCatalogComponent)
      },
      {
        path: 'quotes',
        loadComponent: () => import('./features/billing/pages/quote-estimator/quote-estimator.component').then(m => m.QuoteEstimatorComponent)
      },
      {
        path: 'invoices',
        loadComponent: () => import('./features/billing/pages/invoice-ledger/invoice-ledger.component').then(m => m.InvoiceLedgerComponent)
      }
    ]
  },

  // Isolated Garage Back-Office Shell (/garage/...)
  {
    path: 'garage',
    loadComponent: () => import('./layouts/garage-shell/garage-shell.component').then(m => m.GarageShellComponent),
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      },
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
        loadComponent: () => import('./features/billing/pages/provider-revenue/provider-revenue.component').then(m => m.ProviderRevenueComponent)
      }
    ]
  },

  // Legacy route redirects for seamless compatibility
  { path: 'home', redirectTo: 'client/home', pathMatch: 'full' },
  { path: 'services', redirectTo: 'client/services', pathMatch: 'full' },
  { path: 'billing/quotes', redirectTo: 'client/quotes', pathMatch: 'full' },
  { path: 'billing/invoices', redirectTo: 'client/invoices', pathMatch: 'full' },
  { path: 'billing/revenue', redirectTo: 'garage/revenues', pathMatch: 'full' },
  { path: 'billing/revenues', redirectTo: 'garage/revenues', pathMatch: 'full' },
  { path: 'admin', redirectTo: 'garage/dashboard', pathMatch: 'full' },
  { path: 'admin/dashboard', redirectTo: 'garage/dashboard', pathMatch: 'full' },
  { path: 'admin/invoices', redirectTo: 'garage/invoices', pathMatch: 'full' },
  { path: 'admin/quotes', redirectTo: 'garage/quotes', pathMatch: 'full' },

  {
    path: '**',
    redirectTo: 'client/home'
  }
];
