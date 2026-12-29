import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { WebAuthnService } from '../../core/webauthn.service';
import { apiErrorMessage } from '../../core/api-error';

interface DemoAccount {
  label: string;
  email: string;
  role: string;
}

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly webauthn = inject(WebAuthnService);

  readonly loading = signal(false);
  readonly error = signal('');
  readonly showPassword = signal(false);
  readonly webauthnAvailable = signal(false);
  readonly webauthnLoading = signal(false);

  readonly demoAccounts: DemoAccount[] = [
    { label: 'Amine Ben Salah', email: 'admin@mecanico.tn', role: 'Admin' },
    { label: 'Yassine Trabelsi', email: 'driver@mecanico.tn', role: 'Driver' },
    { label: 'Nizar Gharbi', email: 'fleet@mecanico.tn', role: 'Fleet manager' },
    { label: 'Karim Mansour', email: 'provider@mecanico.tn', role: 'Provider' },
  ];

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  constructor() {
    this.webauthnAvailable.set(this.webauthn.isAvailable());
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: () => {
        const params = new URLSearchParams(window.location.search);
        const returnUrl = params.get('returnUrl');
        const fallback = this.auth.isAdmin() ? '/dashboard' : '/profile';
        void this.router.navigateByUrl(returnUrl && returnUrl.startsWith('/') ? returnUrl : fallback);
      },
      error: (error) => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(error, 'Unable to sign in with these credentials.'));
      },
    });
  }

  async passkeyLogin(): Promise<void> {
    const email = this.form.controls.email.value.trim();
    if (!email) {
      this.error.set('Please enter your email address to sign in with a passkey.');
      return;
    }
    this.webauthnLoading.set(true);
    this.error.set('');
    try {
      const start = await this.webauthn.startAuthentication(email);
      const options = this.webauthn.toGetOptions(start.publicKeyCredentialRequestOptions);

      const assertion = (await navigator.credentials.get({ publicKey: options })) as any;
      if (!assertion) {
        throw new Error('No passkey assertion returned.');
      }

      const request = this.webauthn.encodeAssertionResponse(assertion);
      request.challengeId = start.challengeId;
      request.username = email;

      const response = await this.webauthn.finishAuthentication(request);
      this.auth.establishSession(response);

      const fallback = this.auth.isAdmin() ? '/dashboard' : '/profile';
      void this.router.navigateByUrl(fallback);
    } catch (err: any) {
      this.error.set(err?.message || 'Passkey sign-in failed. Try your password instead.');
    } finally {
      this.webauthnLoading.set(false);
    }
  }

  useDemo(account: DemoAccount): void {
    this.form.setValue({ email: account.email, password: 'Password123!' });
    this.error.set('');
  }
}
