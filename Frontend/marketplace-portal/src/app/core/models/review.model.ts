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

export interface ReviewPage {
  content: Review[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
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

export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  PENDING: 'En attente',
  PUBLISHED: 'Publié',
  FLAGGED: 'Signalé',
  REMOVED: 'Retiré',
  REJECTED: 'Rejeté',
};

export const REVIEW_SOURCE_LABELS: Record<ReviewSource, string> = {
  CLIENT: 'Client',
  PROVIDER: 'Prestataire',
};

export const REVIEW_TRANSITIONS: Record<ReviewStatus, ReviewStatus[]> = {
  PENDING: ['PUBLISHED', 'REJECTED'],
  PUBLISHED: ['FLAGGED', 'REMOVED'],
  FLAGGED: ['PUBLISHED', 'REMOVED'],
  REMOVED: ['PUBLISHED'],
  REJECTED: [],
};
