import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { HubAuthService } from '../../core/hub-auth.service';
import {
  EligibleRequest,
  ProviderRating,
  REVIEW_SOURCE_LABELS,
  REVIEW_STATUS_LABELS,
  Review,
} from '../../core/models/review.model';
import { ReviewService } from '../../core/services/review.service';
import { apiErrorMessage } from '../../core/utils/http-error';

type ReviewTab = 'provider' | 'mine' | 'new' | 'inbox';

@Component({
  selector: 'app-reviews-page',
  imports: [FormsModule, DatePipe],
  templateUrl: './reviews-page.component.html',
  styleUrl: './reviews-page.component.css',
})
export class ReviewsPageComponent implements OnInit {
  readonly auth = inject(HubAuthService);
  private readonly reviewService = inject(ReviewService);

  readonly statusLabels = REVIEW_STATUS_LABELS;
  readonly sourceLabels = REVIEW_SOURCE_LABELS;
  readonly starRange = [1, 2, 3, 4, 5];

  readonly activeTab = signal<ReviewTab>('provider');
  readonly statusMessage = signal('');
  readonly errorMessage = signal('');

  // Provider public reviews tab
  readonly selectedProviderId = signal(1);
  readonly providerReviews = signal<Review[]>([]);
  readonly providerRating = signal<ProviderRating | null>(null);
  readonly providerLoading = signal(false);
  readonly providerPage = signal(0);
  readonly providerTotalPages = signal(0);
  readonly flaggingId = signal<string | null>(null);

  // My reviews tab
  readonly myReviews = signal<Review[]>([]);
  readonly myLoading = signal(false);
  readonly myPage = signal(0);
  readonly myTotalPages = signal(0);
  readonly myTotalElements = signal(0);
  readonly editingReviewId = signal<string | null>(null);
  editStars = 5;
  editComment = '';
  readonly savingEdit = signal(false);
  readonly deletingId = signal<string | null>(null);

  // Leave a review tab
  readonly eligible = signal<EligibleRequest[]>([]);
  readonly eligibleLoading = signal(false);
  newRequestId: number | null = null;
  newStars = 5;
  newComment = '';
  readonly submittingNew = signal(false);

  // Provider inbox tab
  readonly inboxReviews = signal<Review[]>([]);
  readonly inboxRating = signal<ProviderRating | null>(null);
  readonly inboxLoading = signal(false);
  readonly inboxPage = signal(0);
  readonly inboxTotalPages = signal(0);
  readonly replyingId = signal<string | null>(null);
  replyDraft = '';
  readonly savingReplyId = signal<string | null>(null);

  readonly providerAverageLabel = computed(() => {
    const r = this.providerRating();
    return r ? r.averageStars.toFixed(1) : '0.0';
  });

  readonly inboxAverageLabel = computed(() => {
    const r = this.inboxRating();
    return r ? r.averageStars.toFixed(1) : '0.0';
  });

  ngOnInit(): void {
    if (this.auth.token()) {
      this.loadProviderReviews(0);
      this.loadEligible();
      this.loadMyReviews(0);
    }
  }

  selectTab(tab: ReviewTab): void {
    this.activeTab.set(tab);
    this.statusMessage.set('');
    this.errorMessage.set('');
    if (!this.auth.token()) return;

    if (tab === 'provider') this.loadProviderReviews(0);
    if (tab === 'mine') this.loadMyReviews(0);
    if (tab === 'new') this.loadEligible();
    if (tab === 'inbox') this.loadInbox(0);
  }

  loadProviderReviews(page: number): void {
    if (!this.auth.token()) return;
    this.providerLoading.set(true);
    this.errorMessage.set('');
    const pid = Number(this.selectedProviderId()) || 1;
    forkJoin({
      reviews: this.reviewService.getProviderReviews(pid, page, 10),
      rating: this.reviewService.getProviderRating(pid),
    }).subscribe({
      next: ({ reviews, rating }) => {
        this.providerReviews.set(reviews.content);
        this.providerPage.set(reviews.page);
        this.providerTotalPages.set(reviews.totalPages);
        this.providerRating.set(rating);
        this.providerLoading.set(false);
      },
      error: (err) => {
        this.errorMessage.set(apiErrorMessage(err, 'Impossible de charger les avis du prestataire.'));
        this.providerLoading.set(false);
      },
    });
  }

  flagReview(review: Review): void {
    const reason = window.prompt('Pourquoi signaler cet avis ? (obligatoire)');
    if (reason === null || reason.trim().length === 0) return;

    this.flaggingId.set(review.id);
    this.reviewService.flagReview(review.id, reason.trim()).subscribe({
      next: () => {
        this.flaggingId.set(null);
        this.statusMessage.set('Avis signalé. Un administrateur va le vérifier.');
        this.loadProviderReviews(this.providerPage());
      },
      error: (err) => {
        this.flaggingId.set(null);
        this.errorMessage.set(apiErrorMessage(err, 'Impossible de signaler cet avis.'));
      },
    });
  }

  loadMyReviews(page: number): void {
    if (!this.auth.token()) return;
    this.myLoading.set(true);
    this.reviewService.getMyReviews(page, 10).subscribe({
      next: (res) => {
        this.myReviews.set(res.content);
        this.myPage.set(res.page);
        this.myTotalPages.set(res.totalPages);
        this.myTotalElements.set(res.totalElements);
        this.myLoading.set(false);
      },
      error: (err) => {
        this.errorMessage.set(apiErrorMessage(err, 'Impossible de charger vos avis.'));
        this.myLoading.set(false);
      },
    });
  }

  isEditable(review: Review): boolean {
    return review.status === 'PENDING' || review.status === 'PUBLISHED';
  }

  startEdit(review: Review): void {
    this.editingReviewId.set(review.id);
    this.editStars = review.stars;
    this.editComment = review.comment ?? '';
  }

  cancelEdit(): void {
    this.editingReviewId.set(null);
  }

  saveEdit(review: Review): void {
    this.savingEdit.set(true);
    this.errorMessage.set('');
    this.reviewService
      .updateReview(review.id, {
        stars: Number(this.editStars),
        comment: this.editComment.trim() || null,
      })
      .subscribe({
        next: (updated) => {
          this.myReviews.update((list) => list.map((r) => (r.id === updated.id ? updated : r)));
          this.editingReviewId.set(null);
          this.savingEdit.set(false);
          this.statusMessage.set('Avis mis à jour.');
        },
        error: (err) => {
          this.savingEdit.set(false);
          this.errorMessage.set(apiErrorMessage(err, 'Impossible de modifier cet avis.'));
        },
      });
  }

  deleteMyReview(review: Review): void {
    if (!window.confirm('Retirer définitivement cet avis de la plateforme ?')) return;
    this.deletingId.set(review.id);
    this.reviewService.deleteReview(review.id).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.statusMessage.set('Avis retiré.');
        this.loadMyReviews(this.myPage());
      },
      error: (err) => {
        this.deletingId.set(null);
        this.errorMessage.set(apiErrorMessage(err, 'Impossible de retirer cet avis.'));
      },
    });
  }

  loadEligible(): void {
    if (!this.auth.token()) return;
    this.eligibleLoading.set(true);
    this.reviewService.getEligible().subscribe({
      next: (reqs) => {
        this.eligible.set(reqs);
        if (reqs.length > 0 && !reqs.some((r) => r.requestId === this.newRequestId)) {
          this.newRequestId = reqs[0].requestId;
        }
        this.eligibleLoading.set(false);
      },
      error: (err) => {
        this.errorMessage.set(apiErrorMessage(err, 'Impossible de charger les demandes éligibles.'));
        this.eligibleLoading.set(false);
      },
    });
  }

  submitNewReview(): void {
    if (!this.newRequestId) return;
    this.submittingNew.set(true);
    this.errorMessage.set('');
    this.reviewService
      .createReview({
        requestId: Number(this.newRequestId),
        stars: Number(this.newStars),
        comment: this.newComment.trim() || null,
      })
      .subscribe({
        next: () => {
          this.submittingNew.set(false);
          this.newComment = '';
          this.newStars = 5;
          this.statusMessage.set('Merci ! Votre avis a été publié.');
          this.loadEligible();
          this.selectTab('mine');
        },
        error: (err) => {
          this.submittingNew.set(false);
          this.errorMessage.set(apiErrorMessage(err, "Impossible de publier l'avis."));
        },
      });
  }

  loadInbox(page: number): void {
    if (!this.auth.token()) return;
    this.inboxLoading.set(true);
    forkJoin({
      reviews: this.reviewService.getProviderReviews('me', page, 10),
      rating: this.reviewService.getProviderRating('me'),
    }).subscribe({
      next: ({ reviews, rating }) => {
        this.inboxReviews.set(reviews.content);
        this.inboxPage.set(reviews.page);
        this.inboxTotalPages.set(reviews.totalPages);
        this.inboxRating.set(rating);
        this.inboxLoading.set(false);
      },
      error: (err) => {
        this.errorMessage.set(apiErrorMessage(err, 'Impossible de charger vos avis reçus.'));
        this.inboxLoading.set(false);
      },
    });
  }

  openReply(review: Review): void {
    this.replyingId.set(review.id);
    this.replyDraft = review.reply?.message ?? '';
  }

  cancelReply(): void {
    this.replyingId.set(null);
    this.replyDraft = '';
  }

  saveReply(review: Review): void {
    const msg = this.replyDraft.trim();
    if (!msg) {
      this.errorMessage.set('Écrivez un message avant de répondre.');
      return;
    }
    this.savingReplyId.set(review.id);
    const op = review.reply
      ? this.reviewService.updateReply(review.id, msg)
      : this.reviewService.replyToReview(review.id, msg);
    op.subscribe({
      next: (reply) => {
        this.inboxReviews.update((list) =>
          list.map((r) => (r.id === review.id ? { ...r, reply } : r)),
        );
        this.savingReplyId.set(null);
        this.replyingId.set(null);
        this.replyDraft = '';
        this.statusMessage.set(review.reply ? 'Réponse mise à jour.' : 'Réponse publiée.');
      },
      error: (err) => {
        this.savingReplyId.set(null);
        this.errorMessage.set(apiErrorMessage(err, 'Impossible de publier la réponse.'));
      },
    });
  }
}
