import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthResponse, User, initialsOf } from './models';

export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  user: User;
}

const STORAGE_KEY = 'mecanico.users.session';
const ACCOUNTS_KEY = 'mecanico.users.saved_accounts';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private stored = this.readSession();
  private readonly _user = signal<User | null>(this.stored?.user ?? null);
  private readonly _token = signal<string | null>(this.stored?.accessToken ?? null);
  private readonly _savedAccounts = signal<StoredSession[]>(this.readSavedAccounts());

  readonly user = this._user.asReadonly();
  readonly token = this._token.asReadonly();
  readonly savedAccounts = this._savedAccounts.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this._token() && this._user()));
  readonly isAdmin = computed(() => this._user()?.role === 'ADMIN');
  readonly initials = computed(() => initialsOf(this._user()));

  currentRefreshToken(): string | null {
    return this.stored?.refreshToken ?? null;
  }

  constructor() {
    if (this.stored && this.stored.expiresAt > 0 && this.stored.expiresAt <= Date.now()) {
      this.clearSession();
    }
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${environment.apiBaseUrl}/auth/login`, { email, password })
      .pipe(tap((response) => this.persist(response)));
  }

  /**
   * Establish a session from an already-issued AuthResponse (e.g. after a successful
   * WebAuthn / passkey authentication), without re-sending credentials.
   */
  establishSession(response: AuthResponse): void {
    this.persist(response);
  }

  register(payload: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    phone?: string;
    companyName?: string;
    role: string;
  }): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${environment.apiBaseUrl}/auth/register`, payload)
      .pipe(tap((response) => this.persist(response)));
  }

  refreshProfile(): Observable<User> {
    return this.http
      .get<User>(`${environment.apiBaseUrl}/users/me`)
      .pipe(tap((user) => this.patchUser(user)));
  }

  patchUser(user: User): void {
    this._user.set(user);
    if (this.stored) {
      this.stored = { ...this.stored, user };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.stored));
    }
  }

  logout(): void {
    const currentEmail = this._user()?.email;
    const refreshToken = this.stored?.refreshToken;
    if (refreshToken) {
      this.http
        .post(`${environment.apiBaseUrl}/auth/logout`, { refreshToken })
        .subscribe({ error: () => undefined });
    }
    if (currentEmail) {
      this.removeSavedAccount(currentEmail);
    }
    this.clearSession();
    window.location.href = 'http://localhost:4202';
  }

  goToAddAccount(): void {
    this.clearSession();
    void this.router.navigate(['/login']);
  }

  switchAccount(email: string): void {
    const target = this._savedAccounts().find((s) => s.user.email === email);
    if (!target) {
      this.goToAddAccount();
      return;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(target));
    this.stored = target;
    this._token.set(target.accessToken);
    this._user.set(target.user);
    void this.router.navigate([target.user.role === 'ADMIN' ? '/dashboard' : '/profile']);
  }

  clearSession(): void {
    localStorage.removeItem(STORAGE_KEY);
    this.stored = null;
    this._token.set(null);
    this._user.set(null);
  }

  hasAnyRole(...roles: string[]): boolean {
    const role = this._user()?.role;
    return Boolean(role && roles.includes(role));
  }

  private persist(response: AuthResponse): void {
    const session: StoredSession = {
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
      expiresAt: Date.now() + response.expiresIn * 1000,
      user: response.user,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    this.stored = session;
    this._token.set(session.accessToken);
    this._user.set(session.user);
    this.upsertSavedAccount(session);
  }

  private upsertSavedAccount(session: StoredSession): void {
    const next = [
      session,
      ...this._savedAccounts().filter((s) => s.user.email !== session.user.email),
    ].slice(0, 6);
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(next));
    this._savedAccounts.set(next);
  }

  private removeSavedAccount(email: string): void {
    const next = this._savedAccounts().filter((s) => s.user.email !== email);
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(next));
    this._savedAccounts.set(next);
  }

  private readSavedAccounts(): StoredSession[] {
    try {
      const raw = localStorage.getItem(ACCOUNTS_KEY);
      if (!raw) {
        return this.stored ? [this.stored] : [];
      }
      const parsed = JSON.parse(raw) as StoredSession[];
      return Array.isArray(parsed) ? parsed.filter((s) => Boolean(s?.accessToken && s?.user)) : [];
    } catch {
      return [];
    }
  }

  private readSession(): StoredSession | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as StoredSession;
      return parsed?.accessToken && parsed?.user ? parsed : null;
    } catch {
      return null;
    }
  }
}
