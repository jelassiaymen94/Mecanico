import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  ForumPost,
  ForumThread,
  POST_STATUS_CLASSES,
  POST_STATUS_LABELS,
  POST_TRANSITIONS,
  PostStatus,
  THREAD_STATUS_CLASSES,
  THREAD_STATUS_LABELS,
  THREAD_TRANSITIONS,
  ThreadStatus,
  formatForumDate,
} from '../../../../core/models/forum.model';
import { AuthService } from '../../../../core/auth.service';
import { ForumService } from '../../../../core/services/forum.service';
import { ToastService } from '../../../../core/toast.service';
import { apiErrorMessage } from '../../../../core/utils/http-error';

@Component({
  selector: 'app-forum-thread',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './forum-thread.component.html',
})
export class ForumThreadComponent implements OnInit {
  private readonly forumService = inject(ForumService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly threadStatusLabels = THREAD_STATUS_LABELS;
  readonly threadStatusClasses = THREAD_STATUS_CLASSES;
  readonly postStatusLabels = POST_STATUS_LABELS;
  readonly postStatusClasses = POST_STATUS_CLASSES;
  readonly threadActionLabels: Record<ThreadStatus, string> = {
    OPEN: 'Rouvrir',
    LOCKED: 'Verrouiller',
    HIDDEN: 'Masquer',
    DELETED: 'Supprimer',
  };
  readonly formatDate = formatForumDate;
  readonly isAdmin = this.auth.isAdmin;

  readonly threadId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly thread = signal<ForumThread | null>(null);
  readonly posts = signal<ForumPost[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly page = signal(0);
  readonly totalPages = signal(0);
  readonly totalElements = signal(0);
  readonly busy = signal<string | null>(null);
  readonly editingThread = signal(false);
  readonly editingPostId = signal<string | null>(null);

  readonly threadForm = this.formBuilder.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(140)]],
    body: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(4000)]],
  });

  readonly replyForm = this.formBuilder.nonNullable.group({
    body: ['', [Validators.required, Validators.minLength(1), Validators.maxLength(4000)]],
  });

  readonly postForm = this.formBuilder.nonNullable.group({
    body: ['', [Validators.required, Validators.minLength(1), Validators.maxLength(4000)]],
  });

  ngOnInit(): void {
    this.loadThread();
    this.loadPosts(0);
  }

  loadThread(): void {
    this.forumService
      .getThread(this.threadId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (thread) => {
          this.thread.set(thread);
          this.loading.set(false);
        },
        error: (error) => {
          this.error.set(apiErrorMessage(error, 'Impossible de charger ce sujet.'));
          this.loading.set(false);
        },
      });
  }

  loadPosts(page: number): void {
    this.forumService
      .getPosts(this.threadId, page)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.posts.set(response.content);
          this.page.set(response.page);
          this.totalPages.set(response.totalPages);
          this.totalElements.set(response.totalElements);
        },
        error: (error) => {
          this.error.set(apiErrorMessage(error, 'Impossible de charger les réponses.'));
        },
      });
  }

  canEditThread(): boolean {
    const thread = this.thread();
    const user = this.auth.user();
    if (!thread || !user || thread.status === 'DELETED') {
      return false;
    }
    return this.isAdmin() || (thread.authorId === user.id && thread.status !== 'HIDDEN');
  }

  canDeleteThread(): boolean {
    const thread = this.thread();
    if (!thread || thread.status === 'DELETED') {
      return false;
    }
    return this.canEditThread();
  }

  canReply(): boolean {
    return this.thread()?.status === 'OPEN';
  }

  canEditPost(post: ForumPost): boolean {
    const user = this.auth.user();
    if (!user || post.status === 'DELETED') {
      return false;
    }
    return this.isAdmin() || (post.authorId === user.id && post.status === 'VISIBLE');
  }

  threadActions(thread: ForumThread): ThreadStatus[] {
    if (!this.isAdmin()) {
      return [];
    }
    return THREAD_TRANSITIONS[thread.status].filter((status) => status !== 'DELETED');
  }

  postActions(post: ForumPost): PostStatus[] {
    if (!this.isAdmin()) {
      return [];
    }
    return POST_TRANSITIONS[post.status].filter((status) => status !== 'DELETED');
  }

  startEditThread(): void {
    const thread = this.thread();
    if (!thread) {
      return;
    }
    this.threadForm.setValue({ title: thread.title, body: thread.body });
    this.editingThread.set(true);
  }

  cancelEditThread(): void {
    this.editingThread.set(false);
  }

  saveThread(): void {
    if (!this.thread() || this.threadForm.invalid) {
      this.threadForm.markAllAsTouched();
      return;
    }
    const value = this.threadForm.getRawValue();
    this.busy.set('thread-save');
    this.forumService
      .updateThread(this.threadId, { title: value.title.trim(), body: value.body.trim() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (thread) => {
          this.thread.set(thread);
          this.editingThread.set(false);
          this.busy.set(null);
          this.toast.success('Sujet mis à jour.');
        },
        error: (error) => {
          this.busy.set(null);
          this.toast.error(apiErrorMessage(error, 'Impossible de modifier ce sujet.'));
        },
      });
  }

  removeThread(): void {
    if (!window.confirm('Supprimer définitivement ce sujet du forum public ?')) {
      return;
    }
    this.busy.set('thread-delete');
    this.forumService
      .deleteThread(this.threadId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.busy.set(null);
          this.toast.success('Sujet supprimé.');
          void this.router.navigate(['/forum']);
        },
        error: (error) => {
          this.busy.set(null);
          this.toast.error(apiErrorMessage(error, 'Impossible de supprimer ce sujet.'));
        },
      });
  }

  moderateThread(status: ThreadStatus): void {
    if (!window.confirm(`Appliquer le statut « ${this.threadStatusLabels[status]} » à ce sujet ?`)) {
      return;
    }
    this.busy.set('thread-status');
    this.forumService
      .moderateThread(this.threadId, status)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (thread) => {
          this.thread.set(thread);
          this.busy.set(null);
          this.toast.success(`Sujet ${this.threadStatusLabels[status].toLowerCase()}.`);
        },
        error: (error) => {
          this.busy.set(null);
          this.toast.error(apiErrorMessage(error, "Impossible d'appliquer ce statut."));
        },
      });
  }

  submitReply(): void {
    if (this.replyForm.invalid) {
      this.replyForm.markAllAsTouched();
      return;
    }
    const body = this.replyForm.controls.body.value.trim();
    this.busy.set('reply');
    this.forumService
      .createPost(this.threadId, { body })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.busy.set(null);
          this.replyForm.reset({ body: '' });
          this.toast.success('Réponse publiée.');
          this.loadThread();
          this.loadPosts(this.totalPages() > 1 ? this.totalPages() - 1 : 0);
        },
        error: (error) => {
          this.busy.set(null);
          this.toast.error(apiErrorMessage(error, 'Impossible de publier cette réponse.'));
        },
      });
  }

  startEditPost(post: ForumPost): void {
    this.postForm.setValue({ body: post.body });
    this.editingPostId.set(post.id);
  }

  cancelEditPost(): void {
    this.editingPostId.set(null);
  }

  savePost(post: ForumPost): void {
    if (this.postForm.invalid) {
      this.postForm.markAllAsTouched();
      return;
    }
    const body = this.postForm.controls.body.value.trim();
    this.busy.set(post.id);
    this.forumService
      .updatePost(post.id, { body })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.posts.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
          this.editingPostId.set(null);
          this.busy.set(null);
          this.toast.success('Réponse mise à jour.');
        },
        error: (error) => {
          this.busy.set(null);
          this.toast.error(apiErrorMessage(error, 'Impossible de modifier cette réponse.'));
        },
      });
  }

  removePost(post: ForumPost): void {
    if (!window.confirm('Supprimer définitivement cette réponse ?')) {
      return;
    }
    this.busy.set(post.id);
    this.forumService
      .deletePost(post.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.busy.set(null);
          this.toast.success('Réponse supprimée.');
          this.loadThread();
          this.loadPosts(this.page());
        },
        error: (error) => {
          this.busy.set(null);
          this.toast.error(apiErrorMessage(error, 'Impossible de supprimer cette réponse.'));
        },
      });
  }

  moderatePost(post: ForumPost, status: PostStatus): void {
    if (!window.confirm(`Appliquer le statut « ${this.postStatusLabels[status]} » à cette réponse ?`)) {
      return;
    }
    this.busy.set(post.id);
    this.forumService
      .moderatePost(post.id, status)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.posts.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
          this.busy.set(null);
          this.toast.success(`Réponse ${this.postStatusLabels[status].toLowerCase()}.`);
          this.loadThread();
        },
        error: (error) => {
          this.busy.set(null);
          this.toast.error(apiErrorMessage(error, "Impossible d'appliquer ce statut."));
        },
      });
  }
}
