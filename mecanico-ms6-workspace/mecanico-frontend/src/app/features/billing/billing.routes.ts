import { Routes } from '@angular/router';

export const BILLING_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'invoices',
    pathMatch: 'full'
  },
  {
    path: 'quotes',
    loadComponent: () => import('./pages/quote-estimator/quote-estimator.component').then(m => m.QuoteEstimatorComponent)
  },
  {
    path: 'invoices',
    loadComponent: () => import('./pages/invoice-ledger/invoice-ledger.component').then(m => m.InvoiceLedgerComponent)
  },
  {
    path: 'revenue',
    loadComponent: () => import('./pages/provider-revenue/provider-revenue.component').then(m => m.ProviderRevenueComponent)
  }
];
