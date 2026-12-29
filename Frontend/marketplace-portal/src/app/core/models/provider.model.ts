export type ProviderType = 'MECHANIC' | 'TOWING' | 'FUEL' | 'EV_CHARGING' | 'PARKING';
export type ProviderStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';

export type ProviderServiceType =
  | 'OIL_CHANGE'
  | 'TIRE_REPAIR'
  | 'TOWING_LOCAL'
  | 'TOWING_LONG'
  | 'BATTERY_JUMP'
  | 'FUEL_DELIVERY'
  | 'EV_CHARGE_FAST'
  | 'EV_CHARGE_SLOW';

export interface ProviderServiceOffering {
  id?: number;
  providerId?: number;
  serviceType: ProviderServiceType;
  basePrice?: number;
  pricePerKm?: number;
  estimatedDuration?: number;
  active?: boolean;
}

export interface ProviderAvailabilitySlot {
  id?: number;
  providerId?: number;
  dayOfWeek: number;
  openTime?: string;
  closeTime?: string;
  available24h?: boolean;
}

export interface ProviderCatalogItem {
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
  supportedServiceTypes?: ProviderServiceType[];
  services?: ProviderServiceOffering[];
  availabilitySlots?: ProviderAvailabilitySlot[];
}

export interface OpenStatusResponse {
  providerId: number;
  openNow: boolean;
  available24h: boolean;
  message: string;
}

export const PROVIDER_TYPE_LABELS: Record<ProviderType, string> = {
  MECHANIC: 'Mécanicien',
  TOWING: 'Remorquage',
  FUEL: 'Carburant',
  EV_CHARGING: 'Recharge VE',
  PARKING: 'Parking',
};

export const PROVIDER_SERVICE_LABELS: Record<ProviderServiceType, string> = {
  OIL_CHANGE: 'Vidange & Filtres',
  TIRE_REPAIR: 'Réparation Pneu',
  TOWING_LOCAL: 'Remorquage Urbain',
  TOWING_LONG: 'Remorquage Longue Distance',
  BATTERY_JUMP: 'Dépannage Batterie',
  FUEL_DELIVERY: 'Livraison de carburant',
  EV_CHARGE_FAST: 'Recharge Rapide VE',
  EV_CHARGE_SLOW: 'Recharge VE Standard',
};

export const DAY_NAMES: Record<number, string> = {
  1: 'Lundi',
  2: 'Mardi',
  3: 'Mercredi',
  4: 'Jeudi',
  5: 'Vendredi',
  6: 'Samedi',
  7: 'Dimanche',
};
