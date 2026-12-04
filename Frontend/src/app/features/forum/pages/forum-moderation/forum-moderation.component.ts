import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  ForumThread,
  THREAD_STATUS_CLASSES,
  THREAD_STATUS_LABELS,
  THREAD_TRANSITIONS,
  ThreadStatus,
  excerptOf,
  formatForumDate,
} from '../../../../core/models/forum.model';
import { ForumService } from '../../../../core/services/forum.service';
import { ToastService } from '../../../../core/toast.service';
import { apiErrorMessage } from '../../../../core/utils/http-error';

interface StatusFilter {
  value: ThreadStatus | '';
  label: string;
}

@Component({
  selector: 'app-forum-moderation',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './forum-moderation.component.html',
})
export class ForumModerationComponent implements OnInit {
  private readonly forumService = inject(ForumService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly statusLabels = THREAD_STATUS_LABELS;
  readonly statusClasses = THREAD_STATUS_CLASSES;
  readonly formatDate = formatForumDate;
  readonly excerpt = excerptOf;
  readonly actionLabels: Record<ThreadStatus, string> = {
    OPEN: 'Rouvrir',
    LOCKED: 'Verrouiller',
    HIDDEN: 'Masquer',
    DELETED: 'Supprimer',
  };
  readonly filters: StatusFilter[] = [
    { value: '', label: 'Tous' },
    { value: 'OPEN', label: 'Ouverts' },
    { value: 'LOCKED', label: 'Verrouillés' },
    { value: 'HIDDEN', label: 'Masqués' },
    { value: 'DELETED', label: 'Supprimés' },
  ];

  readonly threads = signal<ForumThread[]>([]);
  readonly statusFilter = signal<ThreadStatus | ''>('');
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly page = signal(0);
  readonly totalPages = signal(0);
  readonly totalElements = signal(0);
  readonly busyId = signal<string | null>(null);

  ngOnInit(): void {
    this.load(0);
  }

  load(page: number): void {
    this.loading.set(true);
    this.error.set(null);
    this.forumService
      .getAdminThreads(this.statusFilter(), null, page)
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
          this.error.set(apiErrorMessage(error, 'Impossible de charger les sujets à modérer.'));
          this.loading.set(false);
        },
      });
  }

  setFilter(status: ThreadStatus | ''): void {
    if (this.statusFilter() === status) {
      return;
    }
    this.statusFilter.set(status);
    this.load(0);
  }

  actionsFor(thread: ForumThread): ThreadStatus[] {
    return THREAD_TRANSITIONS[thread.status];
  }

  moderate(thread: ForumThread, status: ThreadStatus): void {
    if (!window.confirm(`Appliquer le statut « ${this.statusLabels[status]} » à ce sujet ?`)) {
      return;
    }
    this.busyId.set(thread.id);
    this.forumService
      .moderateThread(thread.id, status)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.busyId.set(null);
          this.toast.success(`Sujet ${this.statusLabels[status].toLowerCase()}.`);
          this.load(this.page());
        },
        error: (error) => {
          this.busyId.set(null);
          this.toast.error(apiErrorMessage(error, "Impossible d'appliquer ce statut."));
        },
      });
  }
}
