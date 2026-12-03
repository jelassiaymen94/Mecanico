export type ProviderType = 'MECHANIC' | 'TOWING' | 'FUEL' | 'EV_CHARGING' | 'PARKING';

export type ProviderStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';

export type ServiceType = 
  | 'OIL_CHANGE' 
  | 'TIRE_REPAIR' 
  | 'TOWING_LOCAL' 
  | 'TOWING_LONG' 
  | 'BATTERY_JUMP' 
  | 'EV_CHARGE_FAST' 
  | 'EV_CHARGE_SLOW';

export interface ServiceOffering {
  id?: number;
  providerId?: number;
  serviceType: ServiceType;
  basePrice?: number;
  pricePerKm?: number;
  estimatedDuration?: number; // in minutes
  active?: boolean;
}

export interface AvailabilitySlot {
  id?: number;
  providerId?: number;
  dayOfWeek: number; // 1 = Lundi ... 7 = Dimanche
  openTime?: string; // HH:mm:ss or HH:mm
  closeTime?: string; // HH:mm:ss or HH:mm
  available24h?: boolean;
}

export interface Provider {
  id?: number;
  userId?: string;
  name: string;
  type: ProviderType;
  description?: string;
  phone?: string;
  email?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  city?: string;
  status?: ProviderStatus;
  available?: boolean;
  price?: number;
  ratingAvg?: number;
  ratingCount?: number;
  createdAt?: string;
  updatedAt?: string;
  services?: ServiceOffering[];
  availabilitySlots?: AvailabilitySlot[];
}

export interface OpenStatusResponse {
  providerId: number;
  openNow: boolean;
  available24h: boolean;
  currentDayOfWeek?: number;
  currentTime?: string;
  message: string;
}

export const PROVIDER_TYPE_LABELS: Record<ProviderType, { label: string; icon: string; color: string }> = {
  MECHANIC: { label: 'Mécanicien', icon: '🔧', color: '#e21b23' },
  TOWING: { label: 'Remorquage', icon: '🛻', color: '#263442' },
  FUEL: { label: 'Carburant', icon: '⛽', color: '#f39a20' },
  EV_CHARGING: { label: 'Recharge VE', icon: '⚡', color: '#263442' },
  PARKING: { label: 'Parking', icon: '🅿️', color: '#263442' }
};

export const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  OIL_CHANGE: 'Vidange & Filtres',
  TIRE_REPAIR: 'Réparation ou remplacement de pneu',
  TOWING_LOCAL: 'Remorquage Urbain Local',
  TOWING_LONG: 'Remorquage Longue Distance',
  BATTERY_JUMP: 'Dépannage de batterie',
  EV_CHARGE_FAST: 'Recharge Rapide VE (150kW+)',
  EV_CHARGE_SLOW: 'Recharge VE Standard'
};

export const DAY_NAMES: Record<number, string> = {
  1: 'Lundi',
  2: 'Mardi',
  3: 'Mercredi',
  4: 'Jeudi',
  5: 'Vendredi',
  6: 'Samedi',
  7: 'Dimanche'
};
