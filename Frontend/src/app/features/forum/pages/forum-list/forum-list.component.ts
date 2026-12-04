import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  ForumCategory,
  ForumThread,
  THREAD_STATUS_CLASSES,
  THREAD_STATUS_LABELS,
  excerptOf,
  formatForumDate,
} from '../../../../core/models/forum.model';
import { ForumService } from '../../../../core/services/forum.service';
import { apiErrorMessage } from '../../../../core/utils/http-error';

@Component({
  selector: 'app-forum-list',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './forum-list.component.html',
})
export class ForumListComponent implements OnInit {
  private readonly forumService = inject(ForumService);
  private readonly destroyRef = inject(DestroyRef);

  readonly statusLabels = THREAD_STATUS_LABELS;
  readonly statusClasses = THREAD_STATUS_CLASSES;
  readonly formatDate = formatForumDate;
  readonly excerpt = excerptOf;

  readonly categories = signal<ForumCategory[]>([]);
  readonly threads = signal<ForumThread[]>([]);
  readonly selectedCategory = signal<string | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly page = signal(0);
  readonly totalPages = signal(0);
  readonly totalElements = signal(0);

  ngOnInit(): void {
    this.loadCategories();
    this.load(0);
  }

  loadCategories(): void {
    this.forumService
      .getCategories()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (categories) => this.categories.set(categories),
        error: () => this.categories.set([]),
      });
  }

  load(page: number): void {
    this.loading.set(true);
    this.error.set(null);
    this.forumService
      .getThreads(this.selectedCategory(), page)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.threads.set(response.content);
          this.page.set(response.page);
          this.totalPages.set(response.totalPages);
          this.totalElements.set(response.totalElements);
          this.loading.set(false);
        },
        error: (error) => {
          this.error.set(apiErrorMessage(error, 'Impossible de charger les sujets du forum.'));
          this.loading.set(false);
        },
      });
  }

  selectCategory(categoryId: string | null): void {
    if (this.selectedCategory() === categoryId) {
      return;
    }
    this.selectedCategory.set(categoryId);
    this.load(0);
  }

  categoryName(categoryId: string): string {
    return this.categories().find((category) => category.id === categoryId)?.name ?? 'Général';
  }
}
