import { PageResponse } from '../../core/models';

export type ReviewStatus = 'PENDING' | 'PUBLISHED' | 'FLAGGED' | 'REMOVED' | 'REJECTED';

export type ReviewSource = 'CLIENT' | 'PROVIDER';

export interface ReviewReply {
  id: string;
  reviewId: string;
  providerId: number;
  message: string;
  repliedAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  requestId: number;
  customerId: number;
  providerId: number;
  stars: number;
  comment: string | null;
  source: ReviewSource;
  status: ReviewStatus;
  flagReason: string | null;
  moderationComment: string | null;
  createdAt: string;
  updatedAt: string;
  reply: ReviewReply | null;
}

export interface ReviewCreateRequest {
  requestId: number;
  stars: number;
  comment: string | null;
}

export interface ReviewUpdateRequest {
  stars: number;
  comment: string | null;
}

export interface EligibleRequest {
  requestId: number;
  providerId: number;
  completedAt: string;
}

export interface ProviderRating {
  providerId: number;
  averageStars: number;
  totalReviews: number;
}

export interface ReviewStats {
  total: number;
  byStatus: Record<string, number>;
  averageStars: number;
}

export type ReviewPage = PageResponse<Review>;

export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  PENDING: 'En attente',
  PUBLISHED: 'Publié',
  FLAGGED: 'Signalé',
  REMOVED: 'Retiré',
  REJECTED: 'Rejeté',
};

export const REVIEW_STATUS_CLASSES: Record<ReviewStatus, string> = {
  PENDING: 'rv-badge--pending',
  PUBLISHED: 'rv-badge--published',
  FLAGGED: 'rv-badge--flagged',
  REMOVED: 'rv-badge--removed',
  REJECTED: 'rv-badge--rejected',
};

export const REVIEW_SOURCE_LABELS: Record<ReviewSource, string> = {
  CLIENT: 'Client',
  PROVIDER: 'Prestataire',
};

/** Allowed lifecycle transitions, mirrors ReviewStatus#canTransitionTo. */
export const REVIEW_TRANSITIONS: Record<ReviewStatus, ReviewStatus[]> = {
  PENDING: ['PUBLISHED', 'REJECTED'],
  PUBLISHED: ['FLAGGED', 'REMOVED'],
  FLAGGED: ['PUBLISHED', 'REMOVED'],
  REMOVED: ['PUBLISHED'],
  REJECTED: [],
};

export function starsOf(value: number): number[] {
  return [1, 2, 3, 4, 5].filter((star) => star <= Math.round(value));
}

export function formatReviewDate(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
