import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { HubAuthService } from '../../core/hub-auth.service';

export interface GarageBrand {
  id: number;
  name: string;
  modelCount?: number;
}

export interface GarageModel {
  id: number;
  brandId: number;
  name: string;
  bodyType?: string;
}

export interface GarageVehicle {
  id: number;
  ownerId: number;
  brandId: number;
  brandName: string;
  modelId: number;
  modelName: string;
  vin: string;
  plate: string;
  year: number;
  fuelType: string;
  mileage: number;
  color?: string;
  nickname?: string;
  vehicleType: string;
  transmission?: string;
  powerHp?: number;
  status: string;
  healthScore: number;
  healthGrade: string;
}

export interface GarageRecord {
  id: number;
  vehicleId: number;
  type: 'SERVICE' | 'REPAIR' | 'INSPECTION' | 'PART_REPLACED';
  serviceDate: string;
  mileage: number;
  description?: string;
  providerName?: string;
  cost?: number;
  currency?: string;
  partName?: string;
}

export interface GarageReminder {
  id: number;
  vehicleId: number;
  type: string;
  title: string;
  nextDueMileage?: number;
  expiryDate?: string;
  status: string;
  due?: boolean;
  overdue?: boolean;
  kmUntilDue?: number;
  daysUntilExpiry?: number;
}

export interface GarageDocument {
  id: number;
  vehicleId: number;
  type: string;
  number?: string;
  issuer?: string;
  expiryDate: string;
  daysUntilExpiry: number;
  expired: boolean;
  expiringSoon: boolean;
}

export interface GarageHealthFactor {
  code: string;
  label: string;
  status: string;
  detail: string;
  penalty: number;
}

export interface GarageNotification {
  id: number;
  title?: string;
  message: string;
  severity?: string;
  read?: boolean;
  createdAt?: string;
}

type GarageTab = 'health' | 'records' | 'reminders' | 'documents';

@Component({
  selector: 'app-garage-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './garage-page.component.html',
  styleUrl: './garage-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GaragePageComponent implements OnInit {
  readonly auth = inject(HubAuthService);
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiBaseUrl}/api`;

  readonly loading = signal(false);
  readonly detailLoading = signal(false);
  readonly saving = signal(false);
  readonly errorMessage = signal('');
  readonly statusMessage = signal('');

  readonly vehicles = signal<GarageVehicle[]>([]);
  readonly selectedVehicle = signal<GarageVehicle | null>(null);
  readonly records = signal<GarageRecord[]>([]);
  readonly reminders = signal<GarageReminder[]>([]);
  readonly documents = signal<GarageDocument[]>([]);
  readonly healthFactors = signal<GarageHealthFactor[]>([]);
  readonly notifications = signal<GarageNotification[]>([]);

  readonly brands = signal<GarageBrand[]>([]);
  readonly models = signal<GarageModel[]>([]);

  readonly activeTab = signal<GarageTab>('health');
  readonly showAddVehicleModal = signal(false);
  readonly showRecordForm = signal(false);
  readonly showReminderForm = signal(false);

  // Quick login
  loginEmail = '';
  loginPassword = '';

  // Mileage quick edit
  mileageInput = 0;

  // Add vehicle form
  newBrandId = 0;
  newModelId = 0;
  newPlate = '';
  newVin = '';
  newYear = 2022;
  newMileage = 45000;
  newFuelType = 'PETROL';
  newTransmission = 'MANUAL';
  newColor = 'Noir Carbone';
  newNickname = '';

  // Add maintenance record form
  recType: 'SERVICE' | 'REPAIR' | 'INSPECTION' | 'PART_REPLACED' = 'SERVICE';
  recDate = new Date().toISOString().slice(0, 10);
  recMileage = 0;
  recProvider = '';
  recCost: number | null = null;
  recPartName = '';
  recDescription = '';

  // Add reminder form
  remType = 'OIL_CHANGE';
  remTitle = '';
  remDueMileage: number | null = null;
  remExpiryDate = '';

  readonly avgHealth = computed(() => {
    const list = this.vehicles();
    if (!list.length) return 0;
    return Math.round(list.reduce((acc, v) => acc + (v.healthScore ?? 0), 0) / list.length);
  });

  readonly overdueCount = computed(() =>
    this.reminders().filter((r) => r.overdue || r.due).length +
    this.documents().filter((d) => d.expired || d.expiringSoon).length,
  );

  readonly needleRotation = computed(() => {
    const score = this.selectedVehicle()?.healthScore ?? 0;
    return -110 + (Math.max(0, Math.min(100, score)) / 100) * 220;
  });

  readonly gaugeDashOffset = computed(() => {
    const score = this.selectedVehicle()?.healthScore ?? 0;
    const total = 220;
    return total - (Math.max(0, Math.min(100, score)) / 100) * total;
  });

  ngOnInit(): void {
    if (this.auth.token()) {
      this.loadGarage();
    }
  }

  private headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${this.auth.token()}` });
  }

  quickSignIn(email: string): void {
    this.errorMessage.set('');
    this.loading.set(true);
    const obs = this.auth.switchToSavedOrDemo(email);
    if (!obs) {
      this.loading.set(false);
      this.loadGarage();
      return;
    }
    obs.subscribe({
      next: () => {
        this.loading.set(false);
        this.loadGarage();
      },
      error: () => {
        this.loading.set(false);
        this.errorMessage.set('Connexion impossible. Vérifiez que le service utilisateurs est actif.');
      },
    });
  }

  submitLogin(): void {
    if (!this.loginEmail.trim() || !this.loginPassword) {
      this.errorMessage.set('Veuillez saisir votre email et mot de passe.');
      return;
    }
    this.errorMessage.set('');
    this.loading.set(true);
    this.auth.login(this.loginEmail.trim(), this.loginPassword).subscribe({
      next: () => {
        this.loading.set(false);
        this.loadGarage();
      },
      error: () => {
        this.loading.set(false);
        this.errorMessage.set('Identifiants invalides.');
      },
    });
  }

  loadGarage(): void {
    if (!this.auth.token()) return;
    this.loading.set(true);
    this.errorMessage.set('');

    const ownerId = this.auth.user()?.id;
    let params = new HttpParams().set('page', '0').set('size', '24');
    if (ownerId && !this.auth.isAdmin()) {
      params = params.set('ownerId', String(ownerId));
    }

    this.http
      .get<{ content: GarageVehicle[] }>(`${this.api}/vehicles`, {
        headers: this.headers(),
        params,
      })
      .subscribe({
        next: (res) => {
          const list = res?.content ?? [];
          this.vehicles.set(list);
          this.loading.set(false);
          if (list.length > 0) {
            const currentId = this.selectedVehicle()?.id;
            const match = list.find((v) => v.id === currentId) ?? list[0];
            this.selectVehicle(match);
          } else {
            this.selectedVehicle.set(null);
          }
        },
        error: (err) => {
          this.loading.set(false);
          if (err?.status === 401) {
            this.auth.clearExpiredSession();
            this.errorMessage.set('Votre session a expiré. Veuillez vous reconnecter.');
          } else {
            this.errorMessage.set(
              'Le service Garage / Passeport Véhicule est momentanément indisponible.',
            );
          }
        },
      });

    this.http
      .get<GarageNotification[]>(`${this.api}/notifications`, { headers: this.headers() })
      .subscribe({
        next: (list) => this.notifications.set(list ?? []),
        error: () => this.notifications.set([]),
      });

    this.http
      .get<GarageBrand[]>(`${this.api}/catalog/brands`, { headers: this.headers() })
      .subscribe({
        next: (list) => this.brands.set(list ?? []),
        error: () => this.brands.set([]),
      });
  }

  selectVehicle(vehicle: GarageVehicle): void {
    this.selectedVehicle.set(vehicle);
    this.mileageInput = vehicle.mileage;
    this.recMileage = vehicle.mileage;
    this.detailLoading.set(true);

    this.http
      .get<{
        vehicle: GarageVehicle;
        health?: { factors?: GarageHealthFactor[] };
        records?: GarageRecord[];
        reminders?: GarageReminder[];
        documents?: GarageDocument[];
      }>(`${this.api}/vehicles/${vehicle.id}/passport`, { headers: this.headers() })
      .subscribe({
        next: (passport) => {
          if (passport.vehicle) {
            this.selectedVehicle.set(passport.vehicle);
            this.mileageInput = passport.vehicle.mileage;
          }
          this.healthFactors.set(passport.health?.factors ?? []);
          this.records.set(passport.records ?? []);
          this.reminders.set(passport.reminders ?? []);
          this.documents.set(passport.documents ?? []);
          this.detailLoading.set(false);
        },
        error: () => {
          this.detailLoading.set(false);
          this.loadVehicleSubResources(vehicle.id);
        },
      });
  }

  private loadVehicleSubResources(vehicleId: number): void {
    this.http
      .get<GarageRecord[]>(`${this.api}/vehicles/${vehicleId}/records`, { headers: this.headers() })
      .subscribe({ next: (r) => this.records.set(r ?? []), error: () => this.records.set([]) });

    this.http
      .get<GarageReminder[]>(`${this.api}/vehicles/${vehicleId}/reminders`, {
        headers: this.headers(),
      })
      .subscribe({
        next: (r) => this.reminders.set(r ?? []),
        error: () => this.reminders.set([]),
      });

    this.http
      .get<GarageDocument[]>(`${this.api}/vehicles/${vehicleId}/documents`, {
        headers: this.headers(),
      })
      .subscribe({
        next: (d) => this.documents.set(d ?? []),
        error: () => this.documents.set([]),
      });
  }

  updateMileage(): void {
    const v = this.selectedVehicle();
    if (!v || this.mileageInput < v.mileage) {
      this.errorMessage.set('Le nouveau kilométrage doit être supérieur ou égal au kilométrage actuel.');
      return;
    }
    this.saving.set(true);
    this.errorMessage.set('');
    this.http
      .patch<GarageVehicle>(
        `${this.api}/vehicles/${v.id}/mileage`,
        { mileage: Number(this.mileageInput) },
        { headers: this.headers() },
      )
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.statusMessage.set('Kilométrage mis à jour.');
          this.vehicles.update((list) => list.map((item) => (item.id === updated.id ? updated : item)));
          this.selectVehicle(updated);
        },
        error: () => {
          this.saving.set(false);
          this.errorMessage.set('Impossible de mettre à jour le kilométrage.');
        },
      });
  }

  openAddVehicleModal(): void {
    this.showAddVehicleModal.set(true);
    this.errorMessage.set('');
    if (this.brands().length > 0 && this.newBrandId === 0) {
      this.newBrandId = this.brands()[0].id;
      this.onBrandChange(this.newBrandId);
    }
  }

  onBrandChange(brandId: number): void {
    this.newBrandId = Number(brandId);
    this.newModelId = 0;
    if (!this.newBrandId) {
      this.models.set([]);
      return;
    }
    this.http
      .get<GarageModel[]>(`${this.api}/catalog/brands/${this.newBrandId}/models`, {
        headers: this.headers(),
      })
      .subscribe({
        next: (list) => {
          this.models.set(list ?? []);
          if (list?.length) {
            this.newModelId = list[0].id;
          }
        },
        error: () => this.models.set([]),
      });
  }

  createVehicle(): void {
    if (!this.newBrandId || !this.newModelId || !this.newPlate.trim() || !this.newVin.trim()) {
      this.errorMessage.set('Marque, modèle, immatriculation et VIN sont obligatoires.');
      return;
    }
    this.saving.set(true);
    this.errorMessage.set('');
    this.http
      .post<GarageVehicle>(
        `${this.api}/vehicles`,
        {
          ownerId: this.auth.user()?.id,
          brandId: Number(this.newBrandId),
          modelId: Number(this.newModelId),
          plate: this.newPlate.trim().toUpperCase(),
          vin: this.newVin.trim().toUpperCase(),
          year: Number(this.newYear),
          mileage: Number(this.newMileage),
          fuelType: this.newFuelType,
          transmission: this.newTransmission,
          color: this.newColor.trim() || null,
          nickname: this.newNickname.trim() || null,
          vehicleType: 'CAR',
          status: 'ACTIVE',
        },
        { headers: this.headers() },
      )
      .subscribe({
        next: (created) => {
          this.saving.set(false);
          this.showAddVehicleModal.set(false);
          this.statusMessage.set(`${created.brandName} ${created.modelName} ajouté au garage.`);
          this.newPlate = '';
          this.newVin = '';
          this.newNickname = '';
          this.loadGarage();
        },
        error: () => {
          this.saving.set(false);
          this.errorMessage.set('Erreur lors de l’ajout du véhicule (vérifiez le VIN / plaque).');
        },
      });
  }

  addRecord(): void {
    const v = this.selectedVehicle();
    if (!v || !this.recDate) return;
    this.saving.set(true);
    this.http
      .post<GarageRecord>(
        `${this.api}/vehicles/${v.id}/records`,
        {
          type: this.recType,
          serviceDate: this.recDate,
          mileage: Number(this.recMileage || v.mileage),
          providerName: this.recProvider.trim() || null,
          cost: this.recCost ? Number(this.recCost) : null,
          currency: 'TND',
          partName: this.recPartName.trim() || null,
          description: this.recDescription.trim() || null,
        },
        { headers: this.headers() },
      )
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.showRecordForm.set(false);
          this.recDescription = '';
          this.recPartName = '';
          this.recCost = null;
          this.statusMessage.set('Entretien enregistré dans le passeport.');
          this.selectVehicle(v);
        },
        error: () => {
          this.saving.set(false);
          this.errorMessage.set('Impossible d’ajouter l’intervention.');
        },
      });
  }

  addReminder(): void {
    const v = this.selectedVehicle();
    if (!v || !this.remTitle.trim()) return;
    this.saving.set(true);
    this.http
      .post<GarageReminder>(
        `${this.api}/vehicles/${v.id}/reminders`,
        {
          type: this.remType,
          title: this.remTitle.trim(),
          nextDueMileage: this.remDueMileage ? Number(this.remDueMileage) : null,
          expiryDate: this.remExpiryDate || null,
        },
        { headers: this.headers() },
      )
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.showReminderForm.set(false);
          this.remTitle = '';
          this.remDueMileage = null;
          this.remExpiryDate = '';
          this.statusMessage.set('Rappel d’entretien créé.');
          this.selectVehicle(v);
        },
        error: () => {
          this.saving.set(false);
          this.errorMessage.set('Impossible de créer le rappel.');
        },
      });
  }

  completeReminder(remId: number): void {
    const v = this.selectedVehicle();
    if (!v) return;
    this.http
      .patch(
        `${this.api}/vehicles/${v.id}/reminders/${remId}/status`,
        { status: 'COMPLETED' },
        { headers: this.headers() },
      )
      .subscribe({
        next: () => {
          this.statusMessage.set('Rappel marqué comme effectué.');
          this.selectVehicle(v);
        },
      });
  }

  recordTypeLabel(type: string): string {
    const map: Record<string, string> = {
      SERVICE: 'Révision',
      REPAIR: 'Réparation',
      INSPECTION: 'Contrôle',
      PART_REPLACED: 'Pièce remplacée',
    };
    return map[type] ?? type;
  }

  fuelLabel(fuel: string): string {
    const map: Record<string, string> = {
      PETROL: 'Essence',
      DIESEL: 'Diesel',
      HYBRID: 'Hybride',
      ELECTRIC: 'Électrique',
      LPG: 'GPL',
    };
    return map[fuel] ?? fuel;
  }

  gradeLabel(grade?: string): string {
    const map: Record<string, string> = {
      EXCELLENT: 'Optimal',
      GOOD: 'Bon état',
      FAIR: 'À surveiller',
      POOR: 'Critique',
    };
    return map[grade ?? ''] ?? 'Évalué';
  }
}
