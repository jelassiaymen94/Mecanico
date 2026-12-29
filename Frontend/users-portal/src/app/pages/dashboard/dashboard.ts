import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { UsersApi } from '../../core/users-api.service';
import {
  ROLE_LABELS,
  STATUS_LABELS,
  User,
  UserAddress,
  UserStats,
  formatDate,
  initialsOf,
} from '../../core/models';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class DashboardComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(UsersApi);

  readonly stats = signal<UserStats | null>(null);
  readonly latestUsers = signal<User[]>([]);
  readonly addresses = signal<UserAddress[]>([]);
  readonly addressCount = signal(0);
  readonly loading = signal(true);

  readonly defaultAddress = computed(
    () => this.addresses().find((a) => a.defaultAddress) ?? this.addresses()[0] ?? null,
  );

  readonly roleLabel = computed(() => {
    const role = this.auth.user()?.role;
    return role ? ROLE_LABELS[role] : '';
  });

  readonly profileCompletion = computed(() => {
    const user = this.auth.user();
    if (!user) {
      return 0;
    }
    const checks = [user.phone, user.bio, user.companyName, user.dateOfBirth, user.avatarUrl];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  });

  readonly completionHint = computed(() => {
    if (this.profileCompletion() >= 80) {
      return 'Your profile is ready for the other Mecanico services.';
    }
    if (this.profileCompletion() >= 40) {
      return 'Add a few more details so providers can reach you easily.';
    }
    return 'Complete your profile to get the most out of Mecanico.';
  });

  readonly roleDistribution = computed(() => {
    const distribution = this.stats()?.usersByRole ?? {};
    const total = Object.values(distribution).reduce((sum, value) => sum + value, 0) || 1;
    return Object.entries(distribution).map(([role, count]) => ({
      role,
      label: ROLE_LABELS[role as keyof typeof ROLE_LABELS] ?? role,
      count,
      percent: Math.round((count / total) * 100),
    }));
  });

  ngOnInit(): void {
    this.auth.refreshProfile().subscribe({ error: () => undefined });
    this.api.getAddresses().subscribe({
      next: (addresses) => {
        this.addresses.set(addresses);
        this.addressCount.set(addresses.length);
      },
      error: () => {
        this.addresses.set([]);
        this.addressCount.set(0);
      },
    });

    if (this.auth.isAdmin()) {
      forkJoin({
        stats: this.api.getStats(),
        users: this.api.searchUsers({ page: 0, size: 5 }),
      }).subscribe({
        next: ({ stats, users }) => {
          this.stats.set(stats);
          this.latestUsers.set(users.content);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
    } else {
      this.loading.set(false);
    }
  }

  initials(user: User): string {
    return initialsOf(user);
  }

  roleLabelOf(role: string): string {
    return ROLE_LABELS[role as keyof typeof ROLE_LABELS] ?? role;
  }

  statusLabelOf(status: string): string {
    return STATUS_LABELS[status as keyof typeof STATUS_LABELS] ?? status;
  }

  readonly formatDate = formatDate;
}
