import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AdminPlatformApi,
  AdminReview,
  AdminReviewStats,
  AdminReviewStatus,
} from '../../core/admin-platform-api.service';
import { ToastService } from '../../core/toast.service';

const REVIEW_TRANSITIONS: Record<AdminReviewStatus, AdminReviewStatus[]> = {
  PENDING: ['PUBLISHED', 'REJECTED'],
  PUBLISHED: ['FLAGGED', 'REMOVED'],
  FLAGGED: ['PUBLISHED', 'REMOVED'],
  REMOVED: ['PUBLISHED'],
  REJECTED: [],
};

const STATUS_LABELS: Record<AdminReviewStatus, string> = {
  PENDING: 'Pending',
  PUBLISHED: 'Published',
  FLAGGED: 'Flagged',
  REMOVED: 'Removed',
  REJECTED: 'Rejected',
};

@Component({
  selector: 'app-admin-reviews',
  imports: [FormsModule, DatePipe],
  templateUrl: './admin-reviews.html',
})
export class AdminReviewsComponent implements OnInit {
  private readonly api = inject(AdminPlatformApi);
  private readonly toast = inject(ToastService);

  readonly reviews = signal<AdminReview[]>([]);
  readonly stats = signal<AdminReviewStats | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly statusFilter = signal<AdminReviewStatus | ''>('');
  readonly page = signal(0);
  readonly totalPages = signal(0);
  readonly totalElements = signal(0);
  readonly moderatingId = signal<string | null>(null);

  readonly starRange = [1, 2, 3, 4, 5];
  readonly statusLabels = STATUS_LABELS;
  readonly filters: Array<{ value: AdminReviewStatus | ''; label: string }> = [
    { value: '', label: 'All statuses' },
    { value: 'PENDING', label: 'Pending' },
    { value: 'PUBLISHED', label: 'Published' },
    { value: 'FLAGGED', label: 'Flagged' },
    { value: 'REMOVED', label: 'Removed' },
    { value: 'REJECTED', label: 'Rejected' },
  ];

  ngOnInit(): void {
    this.loadStats();
    this.load(0);
  }

  load(page = 0): void {
    this.loading.set(true);
    this.error.set('');
    this.api.listReviews(this.statusFilter(), page, 20).subscribe({
      next: (res) => {
        this.reviews.set(res.content);
        this.page.set(res.page);
        this.totalPages.set(res.totalPages);
        this.totalElements.set(res.totalElements);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Review service unavailable (make sure 06e Review Service :8090 is running).');
        this.loading.set(false);
      },
    });
  }

  loadStats(): void {
    this.api.getReviewStats().subscribe({
      next: (s) => this.stats.set(s),
      error: () => this.stats.set(null),
    });
  }

  setFilter(status: AdminReviewStatus | ''): void {
    this.statusFilter.set(status);
    this.load(0);
  }

  transitionsFor(status: AdminReviewStatus): AdminReviewStatus[] {
    return REVIEW_TRANSITIONS[status] ?? [];
  }

  moderate(review: AdminReview, nextStatus: AdminReviewStatus): void {
    const comment = window.prompt(
      `Moderation comment for "${this.statusLabels[nextStatus]}" (optional):`,
      review.moderationComment ?? '',
    );
    if (comment === null) return;

    this.moderatingId.set(review.id);
    this.api.moderateReview(review.id, nextStatus, comment.trim() || null).subscribe({
      next: () => {
        this.moderatingId.set(null);
        this.toast.success(`Review #${review.requestId} moved to ${nextStatus}`);
        this.load(this.page());
        this.loadStats();
      },
      error: () => {
        this.moderatingId.set(null);
        this.toast.error('Failed to apply moderation decision');
      },
    });
  }

  statValue(status: AdminReviewStatus): number {
    return this.stats()?.byStatus?.[status] ?? 0;
  }

  averageLabel(): string {
    return (this.stats()?.averageStars ?? 0).toFixed(2);
  }
}
