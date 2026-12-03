import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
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

  readonly loading = signal(false);
  readonly error = signal('');
  readonly showPassword = signal(false);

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

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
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
