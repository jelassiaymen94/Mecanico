export type RequestCategory = 'REPAIR' | 'SPARE_PART' | 'TOOL_RENTAL';
export type RequestPriority = 'LOW' | 'NORMAL' | 'URGENT';
export type RequestStatus =
  | 'CREATED'
  | 'MATCHING'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export interface ServiceRequestSummary {
  id: number;
  customerId: string;
  vehicleId: number;
  providerId?: number | null;
  partId?: number | null;
  title: string;
  description?: string | null;
  category: RequestCategory;
  status: RequestStatus;
  priority: RequestPriority;
  city?: string | null;
  address?: string | null;
  scheduledAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RequestStatusHistoryItem {
  id: number;
  oldStatus?: RequestStatus | null;
  newStatus: RequestStatus;
  comment?: string | null;
  changedBy?: string | null;
  changedAt: string;
}

export interface ServiceRequestDetails {
  request: ServiceRequestSummary;
  history: RequestStatusHistoryItem[];
}

export interface CreateServiceRequestPayload {
  customerId: string;
  vehicleId: number;
  providerId?: number | null;
  partId?: number | null;
  title: string;
  description?: string | null;
  category: RequestCategory;
  priority?: RequestPriority;
  city?: string | null;
  address?: string | null;
}

export interface RequestPageResponse {
  content: ServiceRequestSummary[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export const REQUEST_CATEGORY_LABELS: Record<RequestCategory, string> = {
  REPAIR: 'Réparation',
  SPARE_PART: 'Pièce détachée',
  TOOL_RENTAL: 'Location outillage',
};

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  CREATED: 'Créée',
  MATCHING: 'Recherche',
  ASSIGNED: 'Assignée',
  IN_PROGRESS: 'En cours',
  COMPLETED: 'Terminée',
  CANCELLED: 'Annulée',
};
