import { Component, computed, HostListener, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { ROLE_LABELS } from '../core/models';

interface NavItem {
  label: string;
  icon: string;
  path: string;
  adminOnly?: boolean;
}

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class ShellComponent {
  readonly avatarSeed = (user: { id: number; email: string }): string =>
    encodeURIComponent(String(user.id ?? user.email));
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly mobileOpen = signal(false);
  readonly profileMenuOpen = signal(false);
  readonly accountModalOpen = signal(false);
  readonly pageTitle = signal('Dashboard');
  readonly roleLabel = computed(() => {
    const role = this.auth.user()?.role;
    return role ? ROLE_LABELS[role] : '';
  });

  /** DiceBear-generated avatar (deterministic, no file storage) when no custom avatar URL is set. */
  readonly dicebearAvatar = computed(() => {
    const u = this.auth.user();
    const seed = u ? String(u.id ?? u.email) : 'mecanico';
    return `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(seed)}&size=96`;
  });

  readonly navItems: NavItem[] = [
    { label: 'Admin Dashboard', icon: 'bi-grid-1x2-fill', path: '/dashboard', adminOnly: true },
    { label: 'User management', icon: 'bi-people', path: '/admin/users', adminOnly: true },
    { label: 'Provider management', icon: 'bi-wrench-adjustable', path: '/admin/providers', adminOnly: true },
    { label: 'Billing & Payments', icon: 'bi-receipt', path: '/admin/billing', adminOnly: true },
    { label: 'Vehicles & Passports', icon: 'bi-car-front', path: '/admin/vehicles', adminOnly: true },
    { label: 'Marketplace', icon: 'bi-shop', path: '/admin/marketplace', adminOnly: true },
    { label: 'Service requests', icon: 'bi-clipboard-check', path: '/admin/requests', adminOnly: true },
    { label: 'Reviews & Ratings', icon: 'bi-star-half', path: '/admin/reviews', adminOnly: true },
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
        this.profileMenuOpen.set(false);
      });
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.profileMenuOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    this.profileMenuOpen.set(false);
    this.accountModalOpen.set(false);
  }

  toggleProfileMenu(event: Event): void {
    event.stopPropagation();
    this.profileMenuOpen.update((open) => !open);
  }

  closeProfileMenu(): void {
    this.profileMenuOpen.set(false);
  }

  openAccountModal(): void {
    this.profileMenuOpen.set(false);
    this.accountModalOpen.set(true);
  }

  closeAccountModal(): void {
    this.accountModalOpen.set(false);
  }

  switchToAccount(email: string): void {
    this.accountModalOpen.set(false);
    this.auth.switchAccount(email);
  }

  addAnotherAccount(): void {
    this.accountModalOpen.set(false);
    this.auth.goToAddAccount();
  }

  toggleSidebar(): void {
    this.mobileOpen.update((open) => !open);
  }

  closeSidebar(): void {
    this.mobileOpen.set(false);
  }

  logout(): void {
    this.auth.logout();
  }

  private titleFor(url: string): string {
    if (url.startsWith('/profile')) {
      return 'My profile';
    }
    if (url.startsWith('/addresses')) {
      return 'My addresses';
    }
    if (url.startsWith('/admin/users')) {
      return 'User management';
    }
    if (url.startsWith('/admin/reviews')) {
      return 'Reviews & Ratings';
    }
    return 'Dashboard';
  }
}
