export type UserRole = 'ADMIN' | 'DRIVER' | 'FLEET_MANAGER' | 'PROVIDER';
export type UserStatus = 'ACTIVE' | 'PENDING' | 'SUSPENDED' | 'DISABLED';
export type AddressLabel = 'HOME' | 'WORK' | 'OTHER';

export interface User {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  status: UserStatus;
  avatarUrl?: string;
  companyName?: string;
  bio?: string;
  dateOfBirth?: string;
  emailVerified: boolean;
  lastLoginAt?: string;
  createdAt: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  bloodType?: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  user: User;
}

export interface UserAddress {
  id: number;
  label: AddressLabel;
  fullName?: string;
  phone?: string;
  street: string;
  city: string;
  governorate?: string;
  postalCode?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  defaultAddress: boolean;
  accessNotes?: string;
  createdAt: string;
}

export interface AddressPayload {
  label: AddressLabel;
  fullName?: string;
  phone?: string;
  street: string;
  city: string;
  governorate?: string;
  postalCode?: string;
  country?: string;
  latitude?: number | null;
  longitude?: number | null;
  defaultAddress: boolean;
  accessNotes?: string;
}

export interface UserStats {
  totalUsers: number;
  activeUsers: number;
  pendingUsers: number;
  suspendedUsers: number;
  usersByRole: Record<string, number>;
  usersByStatus: Record<string, number>;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface ProfilePayload {
  firstName: string;
  lastName: string;
  phone?: string;
  avatarUrl?: string;
  companyName?: string;
  bio?: string;
  dateOfBirth?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  bloodType?: string;
}

export interface DriverLicense {
  id?: number;
  licenseNumber: string;
  categories: string;
  issueDate: string;
  expiryDate: string;
  notification30Sent?: boolean;
  notification7Sent?: boolean;
}

export interface UserSession {
  id: number;
  browser: string;
  operatingSystem: string;
  ipAddress?: string;
  approximateCity?: string;
  createdAt: string;
  lastActiveAt: string;
  current: boolean;
}

export interface NotificationPreferences {
  quietStart: string;
  quietEnd: string;
  frequency: 'IMMEDIATE' | 'DAILY_DIGEST' | 'WEEKLY_SUMMARY';
  documentsExpiring: boolean;
  maintenanceReminders: boolean;
  licenseExpiring: boolean;
  securityLogins: boolean;
}

export interface AdminCreateUserPayload {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: UserRole;
  status?: UserStatus;
  companyName?: string;
}

export interface AdminUpdateUserPayload {
  firstName: string;
  lastName: string;
  phone?: string;
  avatarUrl?: string;
  companyName?: string;
  bio?: string;
  dateOfBirth?: string;
  role: UserRole;
  status: UserStatus;
}

export interface AdminUserFilters {
  search?: string;
  role?: UserRole | '';
  status?: UserStatus | '';
  page?: number;
  size?: number;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrator',
  DRIVER: 'Driver',
  FLEET_MANAGER: 'Fleet manager',
  PROVIDER: 'Service provider',
};

export const STATUS_LABELS: Record<UserStatus, string> = {
  ACTIVE: 'Active',
  PENDING: 'Pending',
  SUSPENDED: 'Suspended',
  DISABLED: 'Disabled',
};

export const ADDRESS_LABELS: Record<AddressLabel, string> = {
  HOME: 'Home',
  WORK: 'Work',
  OTHER: 'Other',
};

export function initialsOf(user: Pick<User, 'firstName' | 'lastName'> | null | undefined): string {
  if (!user) {
    return 'MC';
  }
  return `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase();
}

export function formatDate(value?: string | null): string {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(value?: string | null): string {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
