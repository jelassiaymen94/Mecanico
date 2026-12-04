import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ForumCategory } from '../../../../core/models/forum.model';
import { ForumService } from '../../../../core/services/forum.service';
import { ToastService } from '../../../../core/toast.service';
import { apiErrorMessage } from '../../../../core/utils/http-error';

@Component({
  selector: 'app-forum-thread-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './forum-thread-form.component.html',
})
export class ForumThreadFormComponent implements OnInit {
  private readonly forumService = inject(ForumService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly categories = signal<ForumCategory[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = this.formBuilder.nonNullable.group({
    categoryId: ['', [Validators.required]],
    title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(140)]],
    body: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(4000)]],
  });

  ngOnInit(): void {
    this.forumService
      .getCategories()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (categories) => {
          this.categories.set(categories);
          if (categories.length > 0) {
            this.form.controls.categoryId.setValue(categories[0].id);
          }
          this.loading.set(false);
        },
        error: (error) => {
          this.error.set(apiErrorMessage(error, 'Impossible de charger les catégories.'));
          this.loading.set(false);
        },
      });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.saving.set(true);
    this.error.set(null);
    this.forumService
      .createThread({
        categoryId: value.categoryId,
        title: value.title.trim(),
        body: value.body.trim(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (thread) => {
          this.saving.set(false);
          this.toast.success('Sujet publié.');
          void this.router.navigate(['/forum', thread.id]);
        },
        error: (error) => {
          this.saving.set(false);
          this.error.set(apiErrorMessage(error, 'Impossible de publier ce sujet.'));
        },
      });
  }

  showError(controlName: 'categoryId' | 'title' | 'body'): boolean {
    const control = this.form.controls[controlName];
    return control.invalid && (control.dirty || control.touched);
  }
}
