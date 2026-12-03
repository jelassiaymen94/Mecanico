import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  ProviderRating,
  REVIEW_SOURCE_LABELS,
  Review,
  formatReviewDate,
} from '../../../../core/models/review.model';
import { ReviewService } from '../../../../core/services/review.service';
import { AuthService } from '../../../../core/auth.service';
import { ToastService } from '../../../../core/toast.service';
import { apiErrorMessage } from '../../../../core/utils/http-error';
import { StarDisplayComponent } from '../../components/star-display/star-display.component';

@Component({
  selector: 'app-provider-reviews',
  standalone: true,
  imports: [RouterLink, StarDisplayComponent],
  templateUrl: './provider-reviews.component.html',
})
export class ProviderReviewsComponent implements OnInit {
  private readonly reviewService = inject(ReviewService);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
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
  readonly flaggingId = signal<string | null>(null);
  readonly selfView = signal(false);

  private providerKey: number | 'me' = 'me';

  ngOnInit(): void {
    const param = this.route.snapshot.paramMap.get('providerId');
    const parsed = param ? Number(param) : Number.NaN;
    this.providerKey = Number.isFinite(parsed) ? parsed : 'me';
    this.selfView.set(this.providerKey === 'me');
    this.load(0);
  }

  load(page: number): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      reviews: this.reviewService.getProviderReviews(this.providerKey, page),
      rating: this.reviewService.getProviderRating(this.providerKey),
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
          this.error.set(apiErrorMessage(error, 'Impossible de charger les avis du prestataire.'));
          this.loading.set(false);
        },
      });
  }

  flag(review: Review): void {
    const reason = window.prompt('Pourquoi signaler cet avis ? (obligatoire)');
    if (reason === null || reason.trim().length === 0) {
      return;
    }
    this.flaggingId.set(review.id);
    this.reviewService
      .flagReview(review.id, reason.trim())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.flaggingId.set(null);
          this.toast.success('Avis signalé. Un administrateur va le vérifier.');
          this.load(this.page());
        },
        error: (error) => {
          this.flaggingId.set(null);
          this.toast.error(apiErrorMessage(error, 'Impossible de signaler cet avis.'));
        },
      });
  }

  isOwnReview(review: Review): boolean {
    return review.customerId === this.auth.user()?.id;
  }

  averageLabel(): string {
    const rating = this.rating();
    return rating ? rating.averageStars.toFixed(1) : '0.0';
  }
}
