import { Routes } from '@angular/router';
import { CatalogComponent } from './components/catalog.component';
import { ProviderAdminComponent } from './components/provider-admin.component';

export const routes: Routes = [
  { path: '', redirectTo: 'catalog', pathMatch: 'full' },
  { path: 'catalog', component: CatalogComponent },
  { path: 'admin', component: ProviderAdminComponent },
  { path: '**', redirectTo: 'catalog' }
];
