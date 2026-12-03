import { Routes } from '@angular/router';

export const BILLING_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'invoices',
    pathMatch: 'full'
  },
  {
    path: 'quotes',
    loadComponent: () => import('./pages/quotes-page/quotes-page.component').then(m => m.QuotesPageComponent)
  },
  {
    path: 'invoices',
    loadComponent: () => import('./pages/invoices-page/invoices-page.component').then(m => m.InvoicesPageComponent)
  },
  {
    path: 'revenues',
    loadComponent: () => import('./pages/revenues-page/revenues-page.component').then(m => m.RevenuesPageComponent)
  }
];
