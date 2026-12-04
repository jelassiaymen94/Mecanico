import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from '../core/auth.service';
import { ROLE_LABELS } from '../core/models';

interface NavItem {
  label: string;
  icon: string;
  path: string;
}

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class ShellComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly mobileOpen = signal(false);
  readonly pageTitle = signal('Dashboard');
  readonly usersPortalUrl = environment.usersPortalUrl;
  readonly roleLabel = computed(() => {
    const role = this.auth.user()?.role;
    return role ? (ROLE_LABELS[role] ?? role) : '';
  });

  readonly navItems = computed<NavItem[]>(() => {
    const items: NavItem[] = [
      { label: 'Dashboard', icon: 'bi-grid-1x2-fill', path: '/dashboard' },
      { label: 'Vehicles', icon: 'bi-car-front-fill', path: '/vehicles' },
      { label: 'Notifications', icon: 'bi-bell-fill', path: '/notifications' },
      { label: 'Marketplace', icon: 'bi-shop', path: '/marketplace' },
      { label: 'Roadside assistance', icon: 'bi-truck', path: '/dispatch' },
      { label: 'Reviews', icon: 'bi-star-fill', path: '/reviews/mine' },
      { label: 'Forum', icon: 'bi-chat-dots-fill', path: '/forum' },
    ];

    if (this.auth.user()?.role === 'PROVIDER') {
      items.push({
        label: 'Reviews received',
        icon: 'bi-chat-square-text-fill',
        path: '/reviews/inbox',
      });
    }
    if (this.auth.isAdmin()) {
      items.push({
        label: 'Review moderation',
        icon: 'bi-shield-check',
        path: '/reviews/moderation',
      });
      items.push({
        label: 'Forum moderation',
        icon: 'bi-shield-exclamation',
        path: '/forum/moderation',
      });
    }
    return items;
  });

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
    if (/^\/vehicles\/new/.test(url)) {
      return 'Register a vehicle';
    }
    if (/^\/vehicles\/\d+\/edit/.test(url)) {
      return 'Edit vehicle';
    }
    if (/^\/vehicles\/\d+/.test(url)) {
      return 'Vehicle passport';
    }
    if (url.startsWith('/vehicles')) {
      return 'My vehicles';
    }
    if (url.startsWith('/notifications')) {
      return 'Notifications';
    }
    if (/^\/marketplace\/new/.test(url)) {
      return 'New listing';
    }
    if (/^\/marketplace\/[^/]+\/edit/.test(url)) {
      return 'Edit listing';
    }
    if (url.startsWith('/marketplace')) {
      return 'Marketplace';
    }
    if (url.startsWith('/dispatch')) {
      return 'Roadside assistance';
    }
    if (/^\/reviews\/new/.test(url)) {
      return 'Leave a review';
    }
    if (/^\/reviews\/inbox/.test(url)) {
      return 'Reviews received';
    }
    if (/^\/reviews\/moderation/.test(url)) {
      return 'Review moderation';
    }
    if (/^\/reviews\/provider\/me/.test(url)) {
      return 'My reviews received';
    }
    if (/^\/reviews\/provider/.test(url)) {
      return 'Provider reviews';
    }
    if (url.startsWith('/reviews')) {
      return 'My reviews';
    }
    if (/^\/forum\/new/.test(url)) {
      return 'New thread';
    }
    if (/^\/forum\/moderation/.test(url)) {
      return 'Forum moderation';
    }
    if (/^\/forum\/[^/]+/.test(url)) {
      return 'Forum thread';
    }
    if (url.startsWith('/forum')) {
      return 'Forum';
    }
    return 'Dashboard';
  }
}
