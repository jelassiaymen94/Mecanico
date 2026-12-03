import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { UserContextService } from '../core/services/user-context.service';
import { AppStateService } from '../core/services/state.service';

interface NavItem {
  label: string;
  icon: string;
  path: string;
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class ShellComponent {
  readonly userContext = inject(UserContextService);
  private readonly state = inject(AppStateService);
  private readonly router = inject(Router);

  readonly mobileOpen = signal(false);
  readonly pageTitle = signal('Accueil');
  readonly selectedClientId = signal<number>(this.userContext.selectedClientId);
  readonly selectedProviderId = signal<number>(this.userContext.selectedProviderId);

  readonly clientNavItems: NavItem[] = [
    { label: 'Accueil', icon: 'bi-house-door-fill', path: '/home' },
    { label: 'Nos Services', icon: 'bi-tools', path: '/services' },
    { label: 'Devis & Pass', icon: 'bi-lightning-charge-fill', path: '/billing/quotes' },
    { label: 'Factures', icon: 'bi-receipt', path: '/billing/invoices' },
  ];

  readonly garageNavItems: NavItem[] = [
    { label: 'Revenus Garage', icon: 'bi-cash-stack', path: '/billing/revenues' },
    { label: 'Tableau de Bord', icon: 'bi-grid-1x2-fill', path: '/garage/dashboard' },
    { label: 'Toutes les Factures', icon: 'bi-file-earmark-text', path: '/garage/invoices' },
    { label: 'Devis Atelier', icon: 'bi-clipboard-data', path: '/garage/quotes' },
  ];

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        this.pageTitle.set(this.titleFor(event.urlAfterRedirects));
        this.mobileOpen.set(false);
      });

    this.userContext.selectedClientId$
      .pipe(takeUntilDestroyed())
      .subscribe((id) => this.selectedClientId.set(id));

    this.userContext.selectedProviderId$
      .pipe(takeUntilDestroyed())
      .subscribe((id) => this.selectedProviderId.set(id));
  }

  onClientChange(clientId: number): void {
    const id = Number(clientId);
    this.userContext.setClientId(id);
    this.state.setClient(id);
    this.state.showInfo('Conducteur actif', this.userContext.getClientName(id));
  }

  onProviderChange(providerId: number): void {
    const id = Number(providerId);
    this.userContext.setProviderId(id);
    this.state.setProvider(id);
    this.state.showInfo('Atelier actif', this.userContext.getGarageName(id));
  }

  toggleSidebar(): void {
    this.mobileOpen.update((open) => !open);
  }

  closeSidebar(): void {
    this.mobileOpen.set(false);
  }

  private titleFor(url: string): string {
    if (url.startsWith('/services')) return 'Nos Services';
    if (url.startsWith('/billing/quotes')) return 'Devis & Pass';
    if (url.startsWith('/billing/invoices')) return 'Factures';
    if (url.startsWith('/billing/revenues') || url.startsWith('/garage/revenues')) return 'Revenus Garage';
    if (url.startsWith('/garage/dashboard')) return 'Tableau de Bord Atelier';
    if (url.startsWith('/garage/invoices')) return 'Toutes les Factures';
    if (url.startsWith('/garage/quotes')) return 'Devis Atelier';
    return 'Accueil';
  }
}
