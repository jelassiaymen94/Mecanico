import { Injectable, inject, signal } from '@angular/core';
import { AdminPlatformApi } from './admin-platform-api.service';

export interface ActiveSubSnapshot {
  userId?: number;
  plan?: 'FREE' | 'SILVER' | 'GOLD';
  loyaltyPoints?: number;
  remainingPoints?: number;
  discountPercent?: number;
  remainingDays?: number | null;
  endDate?: string | null;
}

/**
 * Shared reactive state holding the currently logged-in user's subscription tier
 * and loyalty points for live sync between the top navbar and billing views.
 */
@Injectable({ providedIn: 'root' })
export class UserSubscriptionStateService {
  private readonly api = inject(AdminPlatformApi);

  readonly plan = signal<'FREE' | 'SILVER' | 'GOLD'>('FREE');
  readonly loyaltyPoints = signal(0);
  readonly reservedPoints = signal(0);
  readonly availablePoints = signal(0);
  readonly discountPercent = signal(0);
  readonly remainingDays = signal<number | null>(null);
  readonly endDate = signal<string | null>(null);
  private loadedUserId: number | null = null;

  refresh(userId: number | undefined | null): void {
    if (!userId) {
      this.reset();
      return;
    }
    this.loadedUserId = Number(userId);
    this.api.getActiveSubscription(Number(userId)).subscribe({
      next: (sub) => {
        if (this.loadedUserId !== Number(userId)) return;
        this.applySnapshot(sub);
      },
      error: () => {
        if (this.loadedUserId !== Number(userId)) return;
        this.reset();
      },
    });
  }

  applySnapshot(sub: ActiveSubSnapshot): void {
    this.plan.set(sub.plan ?? 'FREE');
    this.loyaltyPoints.set(sub.remainingPoints ?? sub.loyaltyPoints ?? 0);
    this.discountPercent.set(sub.discountPercent ?? 0);
    this.remainingDays.set(sub.remainingDays ?? null);
    this.endDate.set(sub.endDate ?? null);
  }

  syncIfCurrentUser(userId: number | undefined | null, sub?: ActiveSubSnapshot): void {
    if (!userId || this.loadedUserId !== Number(userId)) return;
    if (sub) {
      this.applySnapshot(sub);
    } else {
      this.refresh(userId);
    }
  }

  reset(): void {
    this.plan.set('FREE');
    this.loyaltyPoints.set(0);
    this.discountPercent.set(0);
    this.remainingDays.set(null);
    this.endDate.set(null);
  }
}
