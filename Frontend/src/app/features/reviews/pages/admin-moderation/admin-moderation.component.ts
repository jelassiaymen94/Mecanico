import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  REVIEW_STATUS_CLASSES,
  REVIEW_STATUS_LABELS,
  REVIEW_TRANSITIONS,
  Review,
  ReviewStats,
  ReviewStatus,
  formatReviewDate,
} from '../../../../core/models/review.model';
import { ReviewService } from '../../../../core/services/review.service';
import { ToastService } from '../../../../core/toast.service';
import { apiErrorMessage } from '../../../../core/utils/http-error';
import { StarDisplayComponent } from '../../components/star-display/star-display.component';

interface StatusFilter {
  value: ReviewStatus | '';
  label: string;
}

@Component({
  selector: 'app-admin-moderation',
  standalone: true,
  imports: [StarDisplayComponent],
  templateUrl: './admin-moderation.component.html',
})
export class AdminModerationComponent implements OnInit {
  private readonly reviewService = inject(ReviewService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly statusLabels = REVIEW_STATUS_LABELS;
  readonly statusClasses = REVIEW_STATUS_CLASSES;
  readonly formatDate = formatReviewDate;
  readonly filters: StatusFilter[] = [
    { value: '', label: 'Tous' },
    { value: 'PENDING', label: 'En attente' },
    { value: 'PUBLISHED', label: 'Publiés' },
    { value: 'FLAGGED', label: 'Signalés' },
    { value: 'REMOVED', label: 'Retirés' },
    { value: 'REJECTED', label: 'Rejetés' },
  ];

  readonly reviews = signal<Review[]>([]);
  readonly stats = signal<ReviewStats | null>(null);
  readonly statusFilter = signal<ReviewStatus | ''>('');
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly page = signal(0);
  readonly totalPages = signal(0);
  readonly totalElements = signal(0);
  readonly moderatingId = signal<string | null>(null);

  ngOnInit(): void {
    this.loadStats();
    this.load(0);
  }

  load(page: number): void {
    this.loading.set(true);
    this.error.set(null);
    this.reviewService
      .listAll(this.statusFilter(), page)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.reviews.set(response.content);
          this.page.set(response.page);
          this.totalPages.set(response.totalPages);
          this.totalElements.set(response.totalElements);
          this.loading.set(false);
        },
        error: (error) => {
          this.error.set(apiErrorMessage(error, 'Impossible de charger les avis à modérer.'));
          this.loading.set(false);
        },
      });
  }

  loadStats(): void {
    this.reviewService
      .getStats()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (stats) => this.stats.set(stats),
        error: () => this.stats.set(null),
      });
  }

  setFilter(status: ReviewStatus | ''): void {
    if (this.statusFilter() === status) {
      return;
    }
    this.statusFilter.set(status);
    this.load(0);
  }

  moderate(review: Review, status: ReviewStatus): void {
    const comment = window.prompt(
      `Commentaire de modération pour « ${this.statusLabels[status]} » (facultatif) :`,
      review.moderationComment ?? '',
    );
    if (comment === null) {
      return;
    }
    this.moderatingId.set(review.id);
    this.reviewService
      .moderateReview(review.id, status, comment.trim() || null)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.moderatingId.set(null);
          this.toast.success(`Avis ${this.statusLabels[status].toLowerCase()}.`);
          this.load(this.page());
          this.loadStats();
        },
        error: (error) => {
          this.moderatingId.set(null);
          this.toast.error(apiErrorMessage(error, "Impossible d'appliquer cette décision."));
        },
      });
  }

  transitionsFor(status: ReviewStatus): ReviewStatus[] {
    return REVIEW_TRANSITIONS[status];
  }

  actionLabel(status: ReviewStatus): string {
    return this.statusLabels[status];
  }

  statValue(status: ReviewStatus): number {
    return this.stats()?.byStatus?.[status] ?? 0;
  }

  averageLabel(): string {
    return (this.stats()?.averageStars ?? 0).toFixed(2);
  }
}
