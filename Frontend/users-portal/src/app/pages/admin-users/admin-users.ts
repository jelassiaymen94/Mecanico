import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth.service';
import { UsersApi } from '../../core/users-api.service';
import { ToastService } from '../../core/toast.service';
import { apiErrorMessage } from '../../core/api-error';
import {
  AdminUpdateUserPayload,
  PageResponse,
  ROLE_LABELS,
  STATUS_LABELS,
  User,
  UserRole,
  UserStats,
  UserStatus,
  formatDate,
  formatDateTime,
  initialsOf,
} from '../../core/models';

@Component({
  selector: 'app-admin-users',
  imports: [ReactiveFormsModule],
  templateUrl: './admin-users.html',
  styleUrl: './admin-users.scss',
})
export class AdminUsersComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(UsersApi);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly users = signal<User[]>([]);
  readonly page = signal<PageResponse<User> | null>(null);
  readonly stats = signal<UserStats | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly saving = signal(false);
  readonly busyId = signal<number | null>(null);
  readonly formError = signal('');
  readonly modalOpen = signal(false);
  readonly editingUser = signal<User | null>(null);
  readonly isEditing = computed(() => this.editingUser() !== null);

  readonly roles: UserRole[] = ['DRIVER', 'PROVIDER', 'FLEET_MANAGER', 'ADMIN'];
  readonly statuses: UserStatus[] = ['ACTIVE', 'PENDING', 'SUSPENDED', 'DISABLED'];
  readonly roleLabels = ROLE_LABELS;
  readonly statusLabels = STATUS_LABELS;

  readonly filters = this.fb.nonNullable.group({
    search: [''],
    role: ['' as UserRole | ''],
    status: ['' as UserStatus | ''],
  });

  readonly form = this.fb.nonNullable.group({
    email: [''],
    password: [''],
    firstName: ['', [Validators.required, Validators.maxLength(80)]],
    lastName: ['', [Validators.required, Validators.maxLength(80)]],
    phone: ['', [Validators.maxLength(30)]],
    companyName: ['', [Validators.maxLength(150)]],
    dateOfBirth: [''],
    avatarUrl: ['', [Validators.maxLength(500)]],
    bio: ['', [Validators.maxLength(1000)]],
    role: ['DRIVER' as UserRole, [Validators.required]],
    status: ['ACTIVE' as UserStatus, [Validators.required]],
  });

  ngOnInit(): void {
    this.loadStats();
    this.loadUsers(0);
  }

  loadStats(): void {
    this.api.getStats().subscribe({
      next: (stats) => this.stats.set(stats),
      error: () => undefined,
    });
  }

  loadUsers(page: number): void {
    this.loading.set(true);
    this.error.set('');
    const value = this.filters.getRawValue();
    this.api
      .searchUsers({
        search: value.search,
        role: value.role,
        status: value.status,
        page,
        size: 10,
      })
      .subscribe({
        next: (response) => {
          this.users.set(response.content);
          this.page.set(response);
          this.loading.set(false);
        },
        error: (error) => {
          this.error.set(apiErrorMessage(error, 'Unable to load users.'));
          this.loading.set(false);
        },
      });
  }

  applyFilters(): void {
    this.loadUsers(0);
  }

  resetFilters(): void {
    this.filters.reset({ search: '', role: '', status: '' });
    this.loadUsers(0);
  }

  openCreate(): void {
    this.editingUser.set(null);
    this.formError.set('');
    this.form.reset({
      email: '',
      password: '',
      firstName: '',
      lastName: '',
      phone: '',
      companyName: '',
      dateOfBirth: '',
      avatarUrl: '',
      bio: '',
      role: 'DRIVER',
      status: 'ACTIVE',
    });
    this.form.controls.email.setValidators([
      Validators.required,
      Validators.email,
      Validators.maxLength(180),
    ]);
    this.form.controls.password.setValidators([
      Validators.required,
      Validators.minLength(8),
      Validators.maxLength(100),
    ]);
    this.form.controls.email.updateValueAndValidity();
    this.form.controls.password.updateValueAndValidity();
    this.modalOpen.set(true);
  }

  openEdit(user: User): void {
    this.editingUser.set(user);
    this.formError.set('');
    this.form.reset({
      email: user.email,
      password: '',
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone ?? '',
      companyName: user.companyName ?? '',
      dateOfBirth: user.dateOfBirth ?? '',
      avatarUrl: user.avatarUrl ?? '',
      bio: user.bio ?? '',
      role: user.role,
      status: user.status,
    });
    this.form.controls.email.clearValidators();
    this.form.controls.password.clearValidators();
    this.form.controls.email.updateValueAndValidity();
    this.form.controls.password.updateValueAndValidity();
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
    this.editingUser.set(null);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.formError.set('');
    const value = this.form.getRawValue();
    const editing = this.editingUser();

    if (editing) {
      const payload: AdminUpdateUserPayload = {
        firstName: value.firstName.trim(),
        lastName: value.lastName.trim(),
        phone: value.phone.trim() || undefined,
        avatarUrl: value.avatarUrl.trim() || undefined,
        companyName: value.companyName.trim() || undefined,
        bio: value.bio.trim() || undefined,
        dateOfBirth: value.dateOfBirth || undefined,
        role: value.role,
        status: value.status,
      };
      this.api.adminUpdateUser(editing.id, payload).subscribe({
        next: () => this.afterSave('User updated.'),
        error: (error) => {
          this.saving.set(false);
          this.formError.set(apiErrorMessage(error, 'Unable to update this user.'));
        },
      });
    } else {
      this.api
        .adminCreateUser({
          email: value.email.trim(),
          password: value.password,
          firstName: value.firstName.trim(),
          lastName: value.lastName.trim(),
          phone: value.phone.trim() || undefined,
          companyName: value.companyName.trim() || undefined,
          role: value.role,
          status: value.status,
        })
        .subscribe({
          next: () => this.afterSave('User created.'),
          error: (error) => {
            this.saving.set(false);
            this.formError.set(apiErrorMessage(error, 'Unable to create this user.'));
          },
        });
    }
  }

  toggleStatus(user: User): void {
    const nextStatus: UserStatus = user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    this.busyId.set(user.id);
    this.api.adminUpdateStatus(user.id, nextStatus).subscribe({
      next: (updated) => {
        this.busyId.set(null);
        this.users.update((list) => list.map((item) => (item.id === updated.id ? updated : item)));
        this.loadStats();
        this.toast.success(`${updated.fullName} is now ${STATUS_LABELS[updated.status].toLowerCase()}.`);
      },
      error: (error) => {
        this.busyId.set(null);
        this.toast.error(apiErrorMessage(error));
      },
    });
  }

  disable(user: User): void {
    if (
      !window.confirm(
        `Disable ${user.fullName}? They will be signed out and will not be able to sign in until reactivated.`,
      )
    ) {
      return;
    }
    this.busyId.set(user.id);
    this.api.adminDeleteUser(user.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.success('Account disabled.');
        this.loadStats();
        this.loadUsers(this.page()?.page ?? 0);
      },
      error: (error) => {
        this.busyId.set(null);
        this.toast.error(apiErrorMessage(error));
      },
    });
  }

  isSelf(user: User): boolean {
    return this.auth.user()?.id === user.id;
  }

  initials(user: User): string {
    return initialsOf(user);
  }

  roleLabel(role: string): string {
    return ROLE_LABELS[role as UserRole] ?? role;
  }

  statusLabel(status: string): string {
    return STATUS_LABELS[status as UserStatus] ?? status;
  }

  pageNumbers(): number[] {
    const total = this.page()?.totalPages ?? 0;
    return Array.from({ length: total }, (_value, index) => index);
  }

  readonly formatDate = formatDate;
  readonly formatDateTime = formatDateTime;

  private afterSave(message: string): void {
    this.saving.set(false);
    this.toast.success(message);
    this.closeModal();
    this.loadStats();
    this.loadUsers(this.page()?.page ?? 0);
  }
}
