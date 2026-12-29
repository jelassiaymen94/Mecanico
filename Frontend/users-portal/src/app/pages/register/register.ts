import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { PwnedPasswordsService } from '../../core/pwned.service';
import { apiErrorMessage } from '../../core/api-error';

function passwordsMatch(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirm = control.get('confirmPassword')?.value;
  return password && confirm && password !== confirm ? { mismatch: true } : null;
}

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.scss',
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly pwned = inject(PwnedPasswordsService);

  readonly loading = signal(false);
  readonly error = signal('');
  readonly showPassword = signal(false);
  readonly passwordPwned = signal(false);
  readonly checkingPassword = signal(false);

  readonly roles = [
    { value: 'DRIVER', label: 'Driver', hint: 'Own and track personal vehicles.' },
    { value: 'PROVIDER', label: 'Service provider', hint: 'Garage, inspection or repair centre.' },
    { value: 'FLEET_MANAGER', label: 'Fleet manager', hint: 'Supervise a corporate vehicle fleet.' },
  ];

  readonly form = this.fb.nonNullable.group(
    {
      firstName: ['', [Validators.required, Validators.maxLength(80)]],
      lastName: ['', [Validators.required, Validators.maxLength(80)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(180)]],
      phone: ['', [Validators.maxLength(30)]],
      companyName: ['', [Validators.maxLength(150)]],
      role: ['DRIVER', [Validators.required]],
      password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(100)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );

  async checkPasswordBreach(): Promise<void> {
    const password = this.form.controls.password.value;
    if (!password || password.length < 8) {
      this.passwordPwned.set(false);
      return;
    }
    this.checkingPassword.set(true);
    try {
      this.passwordPwned.set(await this.pwned.isPwned(password));
    } catch {
      this.passwordPwned.set(false);
    } finally {
      this.checkingPassword.set(false);
    }
  }

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const password = this.form.controls.password.value;
    if (await this.pwned.isPwned(password)) {
      this.passwordPwned.set(true);
      this.error.set(
        'This password has appeared in a known data breach. Please choose a different password.',
      );
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.passwordPwned.set(false);
    const value = this.form.getRawValue();
    this.auth
      .register({
        firstName: value.firstName.trim(),
        lastName: value.lastName.trim(),
        email: value.email.trim(),
        password: value.password,
        phone: value.phone.trim() || undefined,
        companyName: value.companyName.trim() || undefined,
        role: value.role,
      })
      .subscribe({
        next: () => void this.router.navigateByUrl('/profile'),
        error: (error) => {
          this.loading.set(false);
          this.error.set(apiErrorMessage(error, 'Unable to create your account.'));
        },
      });
  }
}

