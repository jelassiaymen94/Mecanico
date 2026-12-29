import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { UsersApi } from '../../core/users-api.service';
import { ToastService } from '../../core/toast.service';
import { PwnedPasswordsService } from '../../core/pwned.service';
import { WebAuthnService } from '../../core/webauthn.service';
import { apiErrorMessage } from '../../core/api-error';
import { DriverLicense, NotificationPreferences, ROLE_LABELS, STATUS_LABELS, UserAddress, UserSession, formatDate, initialsOf } from '../../core/models';

function newPasswordsMatch(control: AbstractControl): ValidationErrors | null {
  const next = control.get('newPassword')?.value;
  const confirm = control.get('confirmNewPassword')?.value;
  return next && confirm && next !== confirm ? { mismatch: true } : null;
}

const DICEBEAR_STYLE = 'avataaars';
const DICEBEAR_BASE = `https://api.dicebear.com/7.x/${DICEBEAR_STYLE}/svg`;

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
  private readonly pwned = inject(PwnedPasswordsService);
  private readonly webauthn = inject(WebAuthnService);

  readonly savingProfile = signal(false);
  readonly savingPassword = signal(false);
  readonly profileError = signal('');
  readonly passwordError = signal('');
  readonly passwordPwned = signal(false);
  readonly checkingPassword = signal(false);
  readonly addresses = signal<UserAddress[]>([]);
  readonly addressesLoading = signal(true);
  readonly avatarFallback = signal(false);
  readonly passkeyAvailable = signal(false);
  readonly passkeyLoading = signal(false);
  readonly passkeyMessage = signal('');
  readonly license = signal<DriverLicense | null>(null);
  readonly licenseSaving = signal(false);
  readonly sessions = signal<UserSession[]>([]);
  readonly notificationPreferences = signal<NotificationPreferences>({ quietStart: '22:00', quietEnd: '07:00', frequency: 'IMMEDIATE', documentsExpiring: true, maintenanceReminders: true, licenseExpiring: true, securityLogins: true });
  readonly notificationSaving = signal(false);
  readonly notificationTypes: Array<{ key: 'documentsExpiring' | 'maintenanceReminders' | 'licenseExpiring' | 'securityLogins'; label: string }> = [
    { key: 'documentsExpiring', label: 'Documents expiring' },
    { key: 'maintenanceReminders', label: 'Oil / tire / maintenance reminders' },
    { key: 'licenseExpiring', label: 'Driver license expiring' },
    { key: 'securityLogins', label: 'Security login alerts' },
  ];

  readonly user = this.auth.user;
  readonly isAdmin = this.auth.isAdmin;
  readonly defaultAddress = computed(
    () => this.addresses().find((a) => a.defaultAddress) ?? this.addresses()[0] ?? null,
  );

  /** DiceBear-generated avatar (deterministic, no file storage) when no custom avatar URL is set. */
  readonly dicebearAvatar = computed(() => {
    const u = this.user();
    const seed = u ? String(u.id ?? u.email) : 'mecanico';
    return `${DICEBEAR_BASE}?seed=${encodeURIComponent(seed)}&size=120`;
  });

  readonly avatarSrc = computed(() => {
    const custom = this.profileForm.controls.avatarUrl.value?.trim();
    return custom || this.dicebearAvatar();
  });

  ngOnInit(): void {
    this.passkeyAvailable.set(this.webauthn.isAvailable());
    this.api.getAddresses().subscribe({
      next: (list) => {
        this.addresses.set(list);
        this.addressesLoading.set(false);
      },
      error: () => this.addressesLoading.set(false),
    });
    this.api.getLicense().subscribe({ next: (license) => {
      this.license.set(license);
      if (license) this.licenseForm.patchValue(license);
    }});
    this.api.getSessions().subscribe({ next: (sessions) => this.sessions.set(sessions) });
    this.api.getNotificationPreferences().subscribe({ next: (preferences) => this.notificationPreferences.set(preferences) });
  }

  async registerPasskey(): Promise<void> {
    this.passkeyLoading.set(true);
    this.passkeyMessage.set('');
    try {
      const start = await this.webauthn.startRegistration();
      const credential = await navigator.credentials.create({
        publicKey: this.webauthn.toCreateOptions(start.publicKeyCredentialCreationOptions),
      });
      if (!credential) {
        throw new Error('No passkey was created.');
      }
      const request = this.webauthn.encodeCreationResponse(credential);
      request.challengeId = start.challengeId;
      await this.webauthn.finishRegistration(request);
      this.passkeyMessage.set('Passkey registered successfully on this device.');
      this.toast.success('Passkey registered successfully.');
    } catch (error: any) {
      this.passkeyMessage.set(error?.message || 'Passkey registration failed.');
    } finally {
      this.passkeyLoading.set(false);
    }
  }

  onAvatarError(): void {
    this.avatarFallback.set(true);
  }

  async onAvatarSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Unable to read this image.'));
        img.src = URL.createObjectURL(file);
      });
      const size = Math.min(image.width, image.height);
      const canvas = document.createElement('canvas');
      canvas.width = 256; canvas.height = 256;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image processing is unavailable.');
      context.drawImage(image, (image.width - size) / 2, (image.height - size) / 2, size, size, 0, 0, 256, 256);
      const webp = canvas.toDataURL('image/webp', 0.82);
      this.profileForm.controls.avatarUrl.setValue(webp);
      this.avatarFallback.set(false);
      this.toast.success('Photo cropped and ready. Save your profile to apply it.');
    } catch (error: any) {
      this.toast.error(error?.message || 'Unable to process this image.');
    } finally {
      input.value = '';
    }
  }

  saveLicense(): void {
    if (this.licenseForm.invalid) { this.licenseForm.markAllAsTouched(); return; }
    this.licenseSaving.set(true);
    this.api.saveLicense(this.licenseForm.getRawValue()).subscribe({
      next: (license) => { this.license.set(license); this.licenseSaving.set(false); this.toast.success('Driver license saved.'); },
      error: (error) => { this.licenseSaving.set(false); this.toast.error(apiErrorMessage(error, 'Unable to save the license.')); },
    });
  }

  revokeSession(session: UserSession): void {
    this.api.revokeSession(session.id).subscribe({
      next: () => { this.sessions.update((items) => items.filter((item) => item.id !== session.id)); this.toast.success('Session disconnected.'); },
      error: (error) => this.toast.error(apiErrorMessage(error, 'Unable to disconnect this session.')),
    });
  }

  revokeOtherSessions(): void {
    const token = this.auth.currentRefreshToken();
    if (!token) return;
    this.api.revokeOtherSessions(token).subscribe({
      next: () => { this.api.getSessions().subscribe({ next: (sessions) => this.sessions.set(sessions) }); this.toast.success('Other sessions disconnected.'); },
      error: (error) => this.toast.error(apiErrorMessage(error, 'Unable to disconnect other sessions.')),
    });
  }

  updateNotificationPreference(key: keyof NotificationPreferences, event: Event): void {
    const input = event.target as HTMLInputElement;
    if (key === 'frequency') return;
    this.notificationPreferences.update((preferences) => ({ ...preferences, [key]: input.type === 'checkbox' ? input.checked : input.value }));
  }

  saveNotificationPreferences(): void {
    this.notificationSaving.set(true);
    this.api.saveNotificationPreferences(this.notificationPreferences()).subscribe({
      next: (preferences) => { this.notificationPreferences.set(preferences); this.notificationSaving.set(false); this.toast.success('Notification preferences saved.'); },
      error: (error) => { this.notificationSaving.set(false); this.toast.error(apiErrorMessage(error, 'Unable to save notification preferences.')); },
    });
  }

  setNotificationFrequency(event: Event): void {
    this.notificationPreferences.update((preferences) => ({ ...preferences, frequency: (event.target as HTMLSelectElement).value as NotificationPreferences['frequency'] }));
  }

  readonly profileForm = this.fb.nonNullable.group({
    firstName: [this.user()?.firstName ?? '', [Validators.required, Validators.maxLength(80)]],
    lastName: [this.user()?.lastName ?? '', [Validators.required, Validators.maxLength(80)]],
    phone: [this.user()?.phone ?? '', [Validators.maxLength(30)]],
    companyName: [this.user()?.companyName ?? '', [Validators.maxLength(150)]],
    dateOfBirth: [this.user()?.dateOfBirth ?? ''],
    avatarUrl: [this.user()?.avatarUrl ?? '', [Validators.maxLength(500)]],
    bio: [this.user()?.bio ?? '', [Validators.maxLength(1000)]],
    emergencyContactName: [this.user()?.emergencyContactName ?? '', [Validators.maxLength(120)]],
    emergencyContactPhone: [this.user()?.emergencyContactPhone ?? '', [Validators.maxLength(30)]],
    bloodType: [this.user()?.bloodType ?? ''],
  });

  readonly licenseForm = this.fb.nonNullable.group({
    licenseNumber: ['', [Validators.required, Validators.maxLength(80)]],
    categories: ['B', [Validators.required]],
    issueDate: ['', [Validators.required]],
    expiryDate: ['', [Validators.required]],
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

  initials(): string {
    return initialsOf(this.user());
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
        emergencyContactName: value.emergencyContactName.trim() || undefined,
        emergencyContactPhone: value.emergencyContactPhone.trim() || undefined,
        bloodType: value.bloodType || undefined,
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

  async checkPasswordBreach(): Promise<void> {
    const password = this.passwordForm.controls.newPassword.value;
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

  async changePassword(): Promise<void> {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    const newPassword = this.passwordForm.controls.newPassword.value;
    if (await this.pwned.isPwned(newPassword)) {
      this.passwordError.set(
        'This password has appeared in a known data breach. Please choose a different password.',
      );
      return;
    }
    this.savingPassword.set(true);
    this.passwordError.set('');
    const { currentPassword } = this.passwordForm.getRawValue();
    this.api.changePassword(currentPassword, newPassword).subscribe({
      next: () => {
        this.savingPassword.set(false);
        this.passwordForm.reset();
        this.passwordPwned.set(false);
        this.toast.success('Password changed successfully.');
      },
      error: (error) => {
        this.savingPassword.set(false);
        this.passwordError.set(apiErrorMessage(error, 'Unable to change your password.'));
      },
    });
  }
}

