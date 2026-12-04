import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EligibleRequest, formatReviewDate } from '../../../../core/models/review.model';
import { ReviewService } from '../../../../core/services/review.service';
import { ToastService } from '../../../../core/toast.service';
import { apiErrorMessage } from '../../../../core/utils/http-error';

@Component({
  selector: 'app-review-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './review-form.component.html',
})
export class ReviewFormComponent implements OnInit {
  private readonly reviewService = inject(ReviewService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly formatDate = formatReviewDate;
  readonly eligible = signal<EligibleRequest[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = this.formBuilder.nonNullable.group({
    requestId: [null as number | null, [Validators.required]],
    stars: [5, [Validators.required, Validators.min(1), Validators.max(5)]],
    comment: ['', [Validators.maxLength(1000)]],
  });

  ngOnInit(): void {
    this.loadEligible();
  }

  loadEligible(): void {
    this.loading.set(true);
    this.error.set(null);
    this.reviewService
      .getEligible()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (requests) => {
          this.eligible.set(requests);
          const requested = Number(this.route.snapshot.queryParamMap.get('requestId'));
          const preselected = requests.find((request) => request.requestId === requested);
          const initial = preselected ?? requests[0];
          if (initial) {
            this.form.controls.requestId.setValue(initial.requestId);
          }
          this.loading.set(false);
        },
        error: (error) => {
          this.error.set(apiErrorMessage(error, 'Impossible de charger vos demandes éligibles.'));
          this.loading.set(false);
        },
      });
  }

  selectStars(stars: number): void {
    this.form.controls.stars.setValue(stars);
    this.form.controls.stars.markAsTouched();
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    if (!value.requestId) {
      return;
    }
    const comment = value.comment.trim();
    this.saving.set(true);
    this.error.set(null);
    this.reviewService
      .createReview({
        requestId: Number(value.requestId),
        stars: Number(value.stars),
        comment: comment || null,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.toast.success('Merci ! Votre avis est publié.');
          void this.router.navigate(['/reviews/mine']);
        },
        error: (error) => {
          this.saving.set(false);
          this.error.set(apiErrorMessage(error, "Impossible de publier l'avis."));
        },
      });
  }
}
