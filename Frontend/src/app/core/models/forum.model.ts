import { PageResponse } from '../../core/models';

export type ThreadStatus = 'OPEN' | 'LOCKED' | 'HIDDEN' | 'DELETED';

export type PostStatus = 'VISIBLE' | 'HIDDEN' | 'DELETED';

export interface ForumCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  position: number;
}

export interface ForumThread {
  id: string;
  categoryId: string;
  categoryName: string;
  authorId: number;
  authorName: string;
  title: string;
  body: string;
  status: ThreadStatus;
  replyCount: number;
  lastActivityAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface ForumPost {
  id: string;
  threadId: string;
  authorId: number;
  authorName: string;
  body: string;
  status: PostStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateThreadRequest {
  categoryId: string;
  title: string;
  body: string;
}

export interface UpdateThreadRequest {
  title: string;
  body: string;
}

export interface CreatePostRequest {
  body: string;
}

export type ForumThreadPage = PageResponse<ForumThread>;
export type ForumPostPage = PageResponse<ForumPost>;

export const THREAD_STATUS_LABELS: Record<ThreadStatus, string> = {
  OPEN: 'Ouvert',
  LOCKED: 'Verrouillé',
  HIDDEN: 'Masqué',
  DELETED: 'Supprimé',
};

export const THREAD_STATUS_CLASSES: Record<ThreadStatus, string> = {
  OPEN: 'fo-badge--open',
  LOCKED: 'fo-badge--locked',
  HIDDEN: 'fo-badge--hidden',
  DELETED: 'fo-badge--deleted',
};

export const POST_STATUS_LABELS: Record<PostStatus, string> = {
  VISIBLE: 'Visible',
  HIDDEN: 'Masquée',
  DELETED: 'Supprimée',
};

export const POST_STATUS_CLASSES: Record<PostStatus, string> = {
  VISIBLE: 'fo-badge--open',
  HIDDEN: 'fo-badge--hidden',
  DELETED: 'fo-badge--deleted',
};

/** Allowed moderation transitions, mirrors ThreadStatus#canTransitionTo. */
export const THREAD_TRANSITIONS: Record<ThreadStatus, ThreadStatus[]> = {
  OPEN: ['LOCKED', 'HIDDEN', 'DELETED'],
  LOCKED: ['OPEN', 'HIDDEN', 'DELETED'],
  HIDDEN: ['OPEN', 'LOCKED', 'DELETED'],
  DELETED: [],
};

/** Allowed moderation transitions, mirrors PostStatus#canTransitionTo. */
export const POST_TRANSITIONS: Record<PostStatus, PostStatus[]> = {
  VISIBLE: ['HIDDEN', 'DELETED'],
  HIDDEN: ['VISIBLE', 'DELETED'],
  DELETED: [],
};

export function formatForumDate(value: string | null | undefined): string {
  if (!value) {
    return '-';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function excerptOf(body: string, length = 160): string {
  const clean = body.replace(/\s+/g, ' ').trim();
  return clean.length <= length ? clean : `${clean.slice(0, length).trimEnd()}…`;
}
