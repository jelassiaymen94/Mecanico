import { HttpClient, HttpHeaders } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { HubAuthService, HubUser } from '../../core/hub-auth.service';

interface UserAddress {
  id: number;
  label: string;
  street: string;
  city: string;
  postalCode?: string;
  defaultAddress: boolean;
}

@Component({
  selector: 'app-profile-page',
  imports: [FormsModule, RouterLink],
  templateUrl: './profile-page.component.html',
  styleUrl: './profile-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePageComponent implements OnInit {
  readonly auth = inject(HubAuthService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly accountParams = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  accountMode(): string | null {
    const mode = this.accountParams().get('mode');
    return mode === 'register' || mode === 'login' ? mode : null;
  }

  returnToProviders(): boolean {
    return this.accountParams().get('returnTo') === 'providers';
  }

  readonly loading = signal(false);
  readonly savingProfile = signal(false);
  readonly savingPassword = signal(false);
  readonly addingAddress = signal(false);
  readonly statusMessage = signal('');
  readonly errorMessage = signal('');

  readonly addresses = signal<UserAddress[]>([]);

  // Quick login fields when unauthenticated
  loginEmail = '';
  loginPassword = '';
  clientFirstName = '';
  clientLastName = '';
  clientEmail = '';
  clientPassword = '';

  // Profile form fields
  firstName = '';
  lastName = '';
  phone = '';
  companyName = '';
  bio = '';

  // Password form fields
  currentPassword = '';
  newPassword = '';

  // New address form fields
  addrLabel = 'HOME';
  addrStreet = '';
  addrCity = 'Tunis';
  addrPostal = '1001';

  constructor() {
    effect(() => {
      const user = this.auth.user();
      if (user) {
        this.firstName = user.firstName ?? '';
        this.lastName = user.lastName ?? '';
        this.phone = user.phone ?? '';
        this.companyName = user.companyName ?? '';
        this.bio = user.bio ?? '';
      }
    });
  }

  ngOnInit(): void {
    if (this.auth.token() && !this.accountMode()) {
      this.loadProfileAndAddresses();
    }
  }

  private headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${this.auth.token()}` });
  }

  loadProfileAndAddresses(): void {
    if (!this.auth.token()) {
      return;
    }
    this.loading.set(true);
    this.http
      .get<HubUser>(`${environment.apiBaseUrl}/api/users/me`, { headers: this.headers() })
      .subscribe({
        next: (user) => {
          this.auth.updateUser(user);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });

    this.http
      .get<UserAddress[]>(`${environment.apiBaseUrl}/api/users/me/addresses`, {
        headers: this.headers(),
      })
      .subscribe({
        next: (list) => this.addresses.set(list),
        error: () => this.addresses.set([]),
      });
  }

  submitLogin(): void {
    if (!this.loginEmail.trim() || !this.loginPassword) {
      this.errorMessage.set('Veuillez saisir votre email et mot de passe.');
      return;
    }
    this.errorMessage.set('');
    this.loading.set(true);
    this.auth.login(this.loginEmail.trim(), this.loginPassword).subscribe({
      next: () => {
        this.loading.set(false);
        this.loginPassword = '';
        this.finishAuthentication();
      },
      error: () => {
        this.loading.set(false);
        this.errorMessage.set('Identifiants invalides.');
      },
    });
  }

  submitClientRegistration(): void {
    if (this.loading()) return;
    this.errorMessage.set('');
    this.statusMessage.set('');
    this.loading.set(true);
    this.auth.registerClient({
      firstName: this.clientFirstName.trim(),
      lastName: this.clientLastName.trim(),
      email: this.clientEmail.trim(),
      password: this.clientPassword,
    }).subscribe({
      next: () => {
        this.loading.set(false);
        this.clientPassword = '';
        this.statusMessage.set('Ton compte Client a été créé.');
        this.finishAuthentication();
      },
      error: error => {
        this.loading.set(false);
        if (error.status === 409) {
          this.errorMessage.set('Un compte utilise déjà cette adresse e-mail. Connecte-toi avec ce compte.');
        } else if (error.status === 400) {
          this.errorMessage.set('Vérifie tes informations. Le mot de passe doit contenir au moins 8 caractères, une majuscule, une minuscule et un chiffre.');
        } else {
          this.errorMessage.set('Impossible de créer le compte pour le moment. Réessaie dans quelques instants.');
        }
      },
    });
  }

  private finishAuthentication(): void {
    if (this.returnToProviders()) {
      void this.router.navigate(['/providers']);
      return;
    }
    if (this.accountMode()) void this.router.navigate(['/profile'], { replaceUrl: true });
    this.loadProfileAndAddresses();
  }

  saveProfile(): void {
    this.savingProfile.set(true);
    this.statusMessage.set('');
    this.errorMessage.set('');
    this.http
      .put<HubUser>(
        `${environment.apiBaseUrl}/api/users/me`,
        {
          firstName: this.firstName.trim(),
          lastName: this.lastName.trim(),
          phone: this.phone.trim() || null,
          companyName: this.companyName.trim() || null,
          bio: this.bio.trim() || null,
        },
        { headers: this.headers() },
      )
      .subscribe({
        next: (updated) => {
          this.auth.updateUser(updated);
          this.savingProfile.set(false);
          this.statusMessage.set('Profil mis à jour.');
        },
        error: () => {
          this.savingProfile.set(false);
          this.errorMessage.set('Erreur lors de la mise à jour du profil.');
        },
      });
  }

  changePassword(): void {
    if (!this.currentPassword || this.newPassword.length < 8) {
      this.errorMessage.set('Le nouveau mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    this.savingPassword.set(true);
    this.statusMessage.set('');
    this.errorMessage.set('');
    this.http
      .put(
        `${environment.apiBaseUrl}/api/users/me/password`,
        { currentPassword: this.currentPassword, newPassword: this.newPassword },
        { headers: this.headers() },
      )
      .subscribe({
        next: () => {
          this.savingPassword.set(false);
          this.currentPassword = '';
          this.newPassword = '';
          this.statusMessage.set('Mot de passe mis à jour.');
        },
        error: () => {
          this.savingPassword.set(false);
          this.errorMessage.set('Mot de passe actuel incorrect.');
        },
      });
  }

  addAddress(): void {
    if (!this.addrStreet.trim() || !this.addrCity.trim()) {
      return;
    }
    this.addingAddress.set(true);
    this.http
      .post<UserAddress>(
        `${environment.apiBaseUrl}/api/users/me/addresses`,
        {
          label: this.addrLabel,
          street: this.addrStreet.trim(),
          city: this.addrCity.trim(),
          postalCode: this.addrPostal.trim() || '1001',
          country: 'Tunisia',
          defaultAddress: this.addresses().length === 0,
        },
        { headers: this.headers() },
      )
      .subscribe({
        next: (created) => {
          this.addresses.update((list) => [...list, created]);
          this.addrStreet = '';
          this.addingAddress.set(false);
          this.statusMessage.set('Adresse ajoutée.');
        },
        error: () => {
          this.addingAddress.set(false);
          this.errorMessage.set('Impossible d’ajouter cette adresse.');
        },
      });
  }

  deleteAddress(id: number): void {
    this.http
      .delete(`${environment.apiBaseUrl}/api/users/me/addresses/${id}`, {
        headers: this.headers(),
      })
      .subscribe({
        next: () => this.addresses.update((list) => list.filter((a) => a.id !== id)),
        error: () => this.errorMessage.set('Suppression impossible.'),
      });
  }
}
