import { Component, HostListener, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { HubAuthService } from './core/hub-auth.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  readonly auth = inject(HubAuthService);
  private readonly router = inject(Router);

  readonly profileMenuOpen = signal(false);
  readonly accountModalOpen = signal(false);
  readonly signingInEmail = signal<string | null>(null);
  readonly authError = signal('');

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
    this.authError.set('');
    this.accountModalOpen.set(true);
  }

  closeAccountModal(): void {
    this.accountModalOpen.set(false);
  }

  signInAs(email: string): void {
    const obs = this.auth.switchToSavedOrDemo(email);
    if (!obs) {
      this.accountModalOpen.set(false);
      return;
    }
    this.signingInEmail.set(email);
    this.authError.set('');
    obs.subscribe({
      next: () => {
        this.signingInEmail.set(null);
        this.accountModalOpen.set(false);
      },
      error: () => {
        this.signingInEmail.set(null);
        this.authError.set('Impossible de connecter ce compte. Ouvrez la page de connexion.');
      },
    });
  }

  goToLogin(): void {
    this.accountModalOpen.set(false);
    void this.router.navigate(['/profile'], { queryParams: { mode: 'login' } });
  }

  logoutToHome(): void {
    this.accountModalOpen.set(false);
    this.auth.logoutToHome();
  }
}
