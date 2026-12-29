import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';

export interface HubUser {
  id: number;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone?: string;
  companyName?: string;
  dateOfBirth?: string;
  avatarUrl?: string;
  bio?: string;
  role: string;
  status?: string;
  emailVerified?: boolean;
  createdAt?: string;
  lastLoginAt?: string;
}

export interface HubSession {
  accessToken: string;
  refreshToken: string;
  user: HubUser;
}

export interface QuickProfile {
  name: string;
  email: string;
  role: string;
  initials: string;
}

const HUB_SESSION_KEY = 'mecanico.hub.session';
const HUB_ACCOUNTS_KEY = 'mecanico.hub.saved_accounts';

@Injectable({ providedIn: 'root' })
export class HubAuthService {
  private readonly http = inject(HttpClient);

  readonly currentSession = signal<HubSession | null>(this.readSession());
  readonly savedAccounts = signal<HubSession[]>(this.readSavedAccounts());

  readonly token = computed(() => this.currentSession()?.accessToken ?? null);
  readonly user = computed(() => this.currentSession()?.user ?? null);
  readonly activeEmail = computed(() => this.currentSession()?.user.email ?? null);
  readonly isAdmin = computed(() => this.currentSession()?.user.role === 'ADMIN');
  readonly roleLabel = computed(() => this.roleName(this.user()?.role));

  readonly activeInitials = computed(() => {
    const u = this.currentSession()?.user;
    if (!u) {
      return '';
    }
    return ((u.firstName?.charAt(0) ?? '') + (u.lastName?.charAt(0) ?? '')).toUpperCase() || 'MC';
  });

  readonly dbDemoProfiles: QuickProfile[] = [
    { name: 'Yassine Trabelsi', email: 'driver@mecanico.tn', role: 'DRIVER', initials: 'YT' },
    { name: 'Salma Khaled', email: 'driver2@mecanico.tn', role: 'DRIVER', initials: 'SK' },
  ];

  login(email: string, password: string): Observable<HubSession> {
    return this.http
      .post<HubSession>(`${environment.apiBaseUrl}/api/auth/login`, { email, password })
      .pipe(
        tap((res) => {
          this.setActiveSession({
            accessToken: res.accessToken,
            refreshToken: res.refreshToken,
            user: res.user,
          });
        }),
      );
  }

  registerClient(details: { firstName: string; lastName: string; email: string; password: string }): Observable<HubSession> {
    return this.http.post<HubSession>(`${environment.apiBaseUrl}/api/auth/register`, { ...details, role: 'DRIVER' })
      .pipe(tap(session => this.setActiveSession(session)));
  }

  roleName(role?: string): string {
    switch (role) {
      case 'DRIVER': return 'Client';
      case 'PROVIDER': return 'Prestataire';
      case 'ADMIN': return 'Administrateur';
      case 'FLEET_MANAGER': return 'Gestionnaire de flotte';
      default: return role ?? '';
    }
  }

  switchToSavedOrDemo(email: string): Observable<HubSession> | null {
    const existing = this.savedAccounts().find((s) => s.user.email === email);
    if (existing && !this.isTokenExpired(existing.accessToken)) {
      this.setActiveSession(existing);
      return null;
    }
    if (!this.dbDemoProfiles.some(profile => profile.email === email)) {
      return throwError(() => new Error('Identifiants nécessaires pour ce compte.'));
    }
    return this.login(email, 'Password123!');
  }

  clearExpiredSession(): void {
    localStorage.removeItem(HUB_SESSION_KEY);
    this.currentSession.set(null);
  }

  private isTokenExpired(token?: string | null): boolean {
    if (!token) return true;
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      if (!payload?.exp) return false;
      return Date.now() >= payload.exp * 1000 - 15000;
    } catch {
      return true;
    }
  }

  updateUser(user: HubUser): void {
    const curr = this.currentSession();
    if (!curr) {
      return;
    }
    this.setActiveSession({ ...curr, user });
  }

  logoutToHome(): void {
    const session = this.currentSession();
    if (session?.refreshToken) {
      this.http
        .post(`${environment.apiBaseUrl}/api/auth/logout`, { refreshToken: session.refreshToken })
        .subscribe({ error: () => undefined });
    }
    if (session?.user.email) {
      const next = this.savedAccounts().filter((s) => s.user.email !== session.user.email);
      localStorage.setItem(HUB_ACCOUNTS_KEY, JSON.stringify(next));
      this.savedAccounts.set(next);
    }
    localStorage.removeItem(HUB_SESSION_KEY);
    this.currentSession.set(null);
    window.location.href = '/';
  }

  private setActiveSession(session: HubSession): void {
    localStorage.setItem(HUB_SESSION_KEY, JSON.stringify(session));
    this.currentSession.set(session);
    const next = [
      session,
      ...this.savedAccounts().filter((s) => s.user.email !== session.user.email),
    ].slice(0, 6);
    localStorage.setItem(HUB_ACCOUNTS_KEY, JSON.stringify(next));
    this.savedAccounts.set(next);
  }

  private readSession(): HubSession | null {
    try {
      const raw = localStorage.getItem(HUB_SESSION_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as HubSession;
      return parsed?.accessToken && parsed?.user ? parsed : null;
    } catch {
      return null;
    }
  }

  private readSavedAccounts(): HubSession[] {
    try {
      const raw = localStorage.getItem(HUB_ACCOUNTS_KEY);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw) as HubSession[];
      return Array.isArray(parsed) ? parsed.filter((s) => Boolean(s?.accessToken && s?.user)) : [];
    } catch {
      return [];
    }
  }
}
