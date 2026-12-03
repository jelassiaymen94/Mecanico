import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { UsersApi } from '../../core/users-api.service';
import { ToastService } from '../../core/toast.service';
import { apiErrorMessage } from '../../core/api-error';
import { ROLE_LABELS, STATUS_LABELS, UserAddress, formatDate } from '../../core/models';

function newPasswordsMatch(control: AbstractControl): ValidationErrors | null {
  const next = control.get('newPassword')?.value;
  const confirm = control.get('confirmNewPassword')?.value;
  return next && confirm && next !== confirm ? { mismatch: true } : null;
}

@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class ProfileComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly api = inject(UsersApi);
  private readonly toast = inject(ToastService);

  readonly savingProfile = signal(false);
  readonly savingPassword = signal(false);
  readonly profileError = signal('');
  readonly passwordError = signal('');
  readonly addresses = signal<UserAddress[]>([]);
  readonly addressesLoading = signal(true);

  readonly user = this.auth.user;
  readonly isAdmin = this.auth.isAdmin;
  readonly defaultAddress = computed(
    () => this.addresses().find((a) => a.defaultAddress) ?? this.addresses()[0] ?? null,
  );

  ngOnInit(): void {
    this.api.getAddresses().subscribe({
      next: (list) => {
        this.addresses.set(list);
        this.addressesLoading.set(false);
      },
      error: () => this.addressesLoading.set(false),
    });
  }

  readonly profileForm = this.fb.nonNullable.group({
    firstName: [this.user()?.firstName ?? '', [Validators.required, Validators.maxLength(80)]],
    lastName: [this.user()?.lastName ?? '', [Validators.required, Validators.maxLength(80)]],
    phone: [this.user()?.phone ?? '', [Validators.maxLength(30)]],
    companyName: [this.user()?.companyName ?? '', [Validators.maxLength(150)]],
    dateOfBirth: [this.user()?.dateOfBirth ?? ''],
    avatarUrl: [this.user()?.avatarUrl ?? '', [Validators.maxLength(500)]],
    bio: [this.user()?.bio ?? '', [Validators.maxLength(1000)]],
  });

  readonly passwordForm = this.fb.nonNullable.group(
    {
      currentPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(100)]],
      confirmNewPassword: ['', [Validators.required]],
    },
    { validators: newPasswordsMatch },
  );

  roleLabel(): string {
    const role = this.user()?.role;
    return role ? ROLE_LABELS[role] : '';
  }

  statusLabel(): string {
    const status = this.user()?.status;
    return status ? STATUS_LABELS[status] : '';
  }

  memberSince(): string {
    return formatDate(this.user()?.createdAt);
  }

  lastLogin(): string {
    return formatDate(this.user()?.lastLoginAt);
  }

  saveProfile(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }
    this.savingProfile.set(true);
    this.profileError.set('');
    const value = this.profileForm.getRawValue();
    this.api
      .updateProfile({
        firstName: value.firstName.trim(),
        lastName: value.lastName.trim(),
        phone: value.phone.trim() || undefined,
        companyName: value.companyName.trim() || undefined,
        dateOfBirth: value.dateOfBirth || undefined,
        avatarUrl: value.avatarUrl.trim() || undefined,
        bio: value.bio.trim() || undefined,
      })
      .subscribe({
        next: (user) => {
          this.auth.patchUser(user);
          this.savingProfile.set(false);
          this.toast.success('Your profile has been updated.');
        },
        error: (error) => {
          this.savingProfile.set(false);
          this.profileError.set(apiErrorMessage(error));
        },
      });
  }

  changePassword(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    this.savingPassword.set(true);
    this.passwordError.set('');
    const { currentPassword, newPassword } = this.passwordForm.getRawValue();
    this.api.changePassword(currentPassword, newPassword).subscribe({
      next: () => {
        this.savingPassword.set(false);
        this.passwordForm.reset();
        this.toast.success('Password changed successfully.');
      },
      error: (error) => {
        this.savingPassword.set(false);
        this.passwordError.set(apiErrorMessage(error, 'Unable to change your password.'));
      },
    });
  }
}
