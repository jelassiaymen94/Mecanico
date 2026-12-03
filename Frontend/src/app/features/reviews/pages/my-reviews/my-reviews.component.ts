import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  REVIEW_SOURCE_LABELS,
  REVIEW_STATUS_CLASSES,
  REVIEW_STATUS_LABELS,
  Review,
  formatReviewDate,
} from '../../../../core/models/review.model';
import { ReviewService } from '../../../../core/services/review.service';
import { ToastService } from '../../../../core/toast.service';
import { apiErrorMessage } from '../../../../core/utils/http-error';
import { StarDisplayComponent } from '../../components/star-display/star-display.component';

@Component({
  selector: 'app-my-reviews',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, StarDisplayComponent],
  templateUrl: './my-reviews.component.html',
})
export class MyReviewsComponent implements OnInit {
  private readonly reviewService = inject(ReviewService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly statusLabels = REVIEW_STATUS_LABELS;
  readonly statusClasses = REVIEW_STATUS_CLASSES;
  readonly sourceLabels = REVIEW_SOURCE_LABELS;
  readonly formatDate = formatReviewDate;

  readonly reviews = signal<Review[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly page = signal(0);
  readonly totalPages = signal(0);
  readonly totalElements = signal(0);
  readonly editingId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly deletingId = signal<string | null>(null);

  readonly editForm = this.formBuilder.nonNullable.group({
    stars: [5, [Validators.required, Validators.min(1), Validators.max(5)]],
    comment: ['', [Validators.maxLength(1000)]],
  });

  ngOnInit(): void {
    this.load(0);
  }

  load(page: number): void {
    this.loading.set(true);
    this.error.set(null);
    this.reviewService
      .getMyReviews(page)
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
          this.error.set(apiErrorMessage(error, 'Impossible de charger vos avis.'));
          this.loading.set(false);
        },
      });
  }

  startEdit(review: Review): void {
    this.editingId.set(review.id);
    this.editForm.setValue({
      stars: review.stars,
      comment: review.comment ?? '',
    });
  }

  cancelEdit(): void {
    this.editingId.set(null);
  }

  saveEdit(review: Review): void {
    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      return;
    }
    const value = this.editForm.getRawValue();
    const comment = value.comment.trim();
    this.saving.set(true);
    this.reviewService
      .updateReview(review.id, { stars: Number(value.stars), comment: comment || null })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.reviews.update((items) =>
            items.map((item) => (item.id === updated.id ? updated : item)),
          );
          this.editingId.set(null);
          this.saving.set(false);
          this.toast.success('Avis mis à jour.');
        },
        error: (error) => {
          this.saving.set(false);
          this.toast.error(apiErrorMessage(error, 'Impossible de modifier cet avis.'));
        },
      });
  }

  remove(review: Review): void {
    if (!window.confirm('Retirer définitivement cet avis de la plateforme ?')) {
      return;
    }
    this.deletingId.set(review.id);
    this.reviewService
      .deleteReview(review.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.deletingId.set(null);
          this.toast.success('Avis retiré.');
          this.load(this.page());
        },
        error: (error) => {
          this.deletingId.set(null);
          this.toast.error(apiErrorMessage(error, 'Impossible de retirer cet avis.'));
        },
      });
  }

  isEditable(review: Review): boolean {
    return review.status === 'PENDING' || review.status === 'PUBLISHED';
  }
}
