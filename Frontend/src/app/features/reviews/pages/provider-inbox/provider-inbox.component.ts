import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  ProviderRating,
  REVIEW_SOURCE_LABELS,
  Review,
  ReviewReply,
  formatReviewDate,
} from '../../../../core/models/review.model';
import { ReviewService } from '../../../../core/services/review.service';
import { ToastService } from '../../../../core/toast.service';
import { apiErrorMessage } from '../../../../core/utils/http-error';
import { StarDisplayComponent } from '../../components/star-display/star-display.component';

@Component({
  selector: 'app-provider-inbox',
  standalone: true,
  imports: [FormsModule, RouterLink, StarDisplayComponent],
  templateUrl: './provider-inbox.component.html',
})
export class ProviderInboxComponent implements OnInit {
  private readonly reviewService = inject(ReviewService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly sourceLabels = REVIEW_SOURCE_LABELS;
  readonly formatDate = formatReviewDate;

  readonly reviews = signal<Review[]>([]);
  readonly rating = signal<ProviderRating | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly page = signal(0);
  readonly totalPages = signal(0);
  readonly totalElements = signal(0);
  readonly editingId = signal<string | null>(null);
  readonly draft = signal('');
  readonly savingId = signal<string | null>(null);

  ngOnInit(): void {
    this.load(0);
  }

  load(page: number): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      reviews: this.reviewService.getProviderReviews('me', page),
      rating: this.reviewService.getProviderRating('me'),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ reviews, rating }) => {
          this.reviews.set(reviews.content);
          this.page.set(reviews.page);
          this.totalPages.set(reviews.totalPages);
          this.totalElements.set(reviews.totalElements);
          this.rating.set(rating);
          this.loading.set(false);
        },
        error: (error) => {
          this.error.set(apiErrorMessage(error, 'Impossible de charger vos avis reçus.'));
          this.loading.set(false);
        },
      });
  }

  openReply(review: Review): void {
    this.editingId.set(review.id);
    this.draft.set(review.reply?.message ?? '');
  }

  cancelReply(): void {
    this.editingId.set(null);
    this.draft.set('');
  }

  saveReply(review: Review): void {
    const message = this.draft().trim();
    if (!message) {
      this.toast.warning('Écrivez un message avant de répondre.');
      return;
    }
    this.savingId.set(review.id);
    const operation = review.reply
      ? this.reviewService.updateReply(review.id, message)
      : this.reviewService.replyToReview(review.id, message);

    operation.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (reply) => {
        this.replaceReply(review.id, reply);
        this.savingId.set(null);
        this.editingId.set(null);
        this.draft.set('');
        this.toast.success(review.reply ? 'Réponse mise à jour.' : 'Réponse publiée.');
      },
      error: (error) => {
        this.savingId.set(null);
        this.toast.error(apiErrorMessage(error, 'Impossible de publier la réponse.'));
      },
    });
  }

  averageLabel(): string {
    const rating = this.rating();
    return rating ? rating.averageStars.toFixed(1) : '0.0';
  }

  private replaceReply(reviewId: string, reply: ReviewReply): void {
    this.reviews.update((items) =>
      items.map((item) => (item.id === reviewId ? { ...item, reply } : item)),
    );
  }
}
