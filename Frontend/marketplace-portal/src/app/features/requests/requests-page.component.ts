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
import { environment } from '../../../environments/environment';
import { HubAuthService } from '../../core/hub-auth.service';
import {
  REQUEST_CATEGORY_LABELS,
  REQUEST_STATUS_LABELS,
  RequestCategory,
  RequestPriority,
  RequestStatus,
  ServiceRequestDetails,
  ServiceRequestSummary,
} from '../../core/models/request.model';
import { ServiceRequestApi } from '../../core/services/request.service';

interface UserVehicleOption {
  id: number;
  brandName: string;
  modelName: string;
  plate: string;
  year: number;
}

@Component({
  selector: 'app-requests-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './requests-page.component.html',
  styleUrl: './requests-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RequestsPageComponent implements OnInit {
  readonly auth = inject(HubAuthService);
  private readonly api = inject(ServiceRequestApi);
  private readonly http = inject(HttpClient);

  readonly categoryLabels = REQUEST_CATEGORY_LABELS;
  readonly statusLabels = REQUEST_STATUS_LABELS;
  readonly categories: RequestCategory[] = ['REPAIR', 'SPARE_PART', 'TOOL_RENTAL'];
  readonly statuses: RequestStatus[] = [
    'CREATED',
    'MATCHING',
    'ASSIGNED',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED',
  ];

  readonly requests = signal<ServiceRequestSummary[]>([]);
  readonly vehicles = signal<UserVehicleOption[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly statusMessage = signal('');
  readonly errorMessage = signal('');

  readonly filterStatus = signal<RequestStatus | ''>('');
  readonly filterCategory = signal<RequestCategory | ''>('');
  readonly selectedDetails = signal<ServiceRequestDetails | null>(null);
  readonly showCreateModal = signal(false);
  readonly editingRequestId = signal<number | null>(null);

  // Create form
  newTitle = '';
  newCategory: RequestCategory = 'REPAIR';
  newPriority: RequestPriority = 'NORMAL';
  newVehicleId = 1;
  newCity = 'Tunis';
  newAddress = '';
  newDescription = '';

  // Assign provider input
  assignProviderId = 1;

  readonly inProgressCount = computed(
    () =>
      this.requests().filter(
        (r) => r.status === 'ASSIGNED' || r.status === 'IN_PROGRESS' || r.status === 'MATCHING',
      ).length,
  );

  readonly completedCount = computed(
    () => this.requests().filter((r) => r.status === 'COMPLETED').length,
  );

  readonly vehicleMap = computed(() => {
    const map = new Map<number, string>();
    for (const v of this.vehicles()) {
      map.set(v.id, `${v.brandName} ${v.modelName} (${v.plate})`);
    }
    return map;
  });

  ngOnInit(): void {
    this.loadRequests();
    this.loadVehicles();
  }

  loadVehicles(): void {
    const token = this.auth.token();
    if (!token) return;
    let params = new HttpParams().set('page', '0').set('size', '50');
    const ownerId = this.auth.user()?.id;
    if (ownerId && !this.auth.isAdmin()) {
      params = params.set('ownerId', String(ownerId));
    }
    this.http
      .get<{ content: UserVehicleOption[] }>(`${environment.apiBaseUrl}/api/vehicles`, {
        headers: new HttpHeaders({ Authorization: `Bearer ${token}` }),
        params,
      })
      .subscribe({
        next: (res) => {
          const list = res.content ?? [];
          this.vehicles.set(list);
          if (list.length > 0) {
            this.newVehicleId = list[0].id;
          }
        },
        error: () => undefined,
      });
  }

  vehicleLabel(id: number): string {
    return this.vehicleMap().get(id) ?? `Véhicule #${id}`;
  }

  loadRequests(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.api
      .list({
        status: this.filterStatus() || undefined,
        category: this.filterCategory() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.requests.set(res.content ?? []);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.errorMessage.set('Le service Demandes est momentanément indisponible.');
        },
      });
  }

  openDetails(req: ServiceRequestSummary): void {
    this.api.getById(req.id).subscribe({
      next: (details) => this.selectedDetails.set(details),
      error: () => this.errorMessage.set('Impossible de charger l’historique de la demande.'),
    });
  }

  isOwnRequest(req: ServiceRequestSummary): boolean {
    const email = this.auth.user()?.email;
    return !email || req.customerId === email;
  }

  openCreateModal(): void {
    this.editingRequestId.set(null);
    this.newTitle = '';
    this.newCategory = 'REPAIR';
    this.newPriority = 'NORMAL';
    this.newCity = 'Tunis';
    this.newAddress = '';
    this.newDescription = '';
    this.showCreateModal.set(true);
  }

  openEditModal(req: ServiceRequestSummary): void {
    this.editingRequestId.set(req.id);
    this.newTitle = req.title;
    this.newCategory = req.category;
    this.newPriority = req.priority;
    this.newVehicleId = req.vehicleId;
    this.newCity = req.city ?? 'Tunis';
    this.newAddress = req.address ?? '';
    this.newDescription = req.description ?? '';
    this.selectedDetails.set(null);
    this.showCreateModal.set(true);
  }

  createRequest(): void {
    if (!this.newTitle.trim()) {
      this.errorMessage.set('Le titre de la demande est obligatoire.');
      return;
    }
    this.saving.set(true);
    this.errorMessage.set('');
    const editId = this.editingRequestId();
    if (editId) {
      this.api
        .update(editId, {
          title: this.newTitle.trim(),
          category: this.newCategory,
          priority: this.newPriority,
          city: this.newCity.trim() || undefined,
          address: this.newAddress.trim() || undefined,
          description: this.newDescription.trim() || undefined,
        })
        .subscribe({
          next: (updated) => {
            this.saving.set(false);
            this.showCreateModal.set(false);
            this.editingRequestId.set(null);
            this.statusMessage.set(`Demande #${updated.request.id} modifiée.`);
            this.loadRequests();
          },
          error: () => {
            this.saving.set(false);
            this.errorMessage.set('Seules les demandes au statut Créée peuvent être modifiées.');
          },
        });
      return;
    }
    this.api
      .create({
        customerId: this.auth.user()?.email ?? 'driver@mecanico.tn',
        vehicleId: Number(this.newVehicleId || 1),
        title: this.newTitle.trim(),
        category: this.newCategory,
        priority: this.newPriority,
        city: this.newCity.trim() || undefined,
        address: this.newAddress.trim() || undefined,
        description: this.newDescription.trim() || undefined,
      })
      .subscribe({
        next: (created) => {
          this.saving.set(false);
          this.showCreateModal.set(false);
          this.newTitle = '';
          this.newAddress = '';
          this.newDescription = '';
          this.statusMessage.set(`Demande #${created.request.id} créée.`);
          this.loadRequests();
        },
        error: () => {
          this.saving.set(false);
          this.errorMessage.set('Erreur lors de la création de la demande.');
        },
      });
  }

  transition(id: number, target: RequestStatus): void {
    this.saving.set(true);
    this.api.changeStatus(id, target).subscribe({
      next: (updated) => {
        this.saving.set(false);
        this.selectedDetails.set(updated);
        this.statusMessage.set(`Demande #${id} passée au statut ${this.statusLabels[target]}.`);
        this.loadRequests();
      },
      error: () => {
        this.saving.set(false);
        this.errorMessage.set('Transition de statut non autorisée.');
      },
    });
  }

  assignProvider(id: number): void {
    this.saving.set(true);
    this.api.assignProvider(id, Number(this.assignProviderId || 1)).subscribe({
      next: (updated) => {
        this.saving.set(false);
        this.selectedDetails.set(updated);
        this.statusMessage.set(`Prestataire #${this.assignProviderId} assigné.`);
        this.loadRequests();
      },
      error: () => {
        this.saving.set(false);
        this.errorMessage.set('Impossible d’assigner un prestataire à ce stade.');
      },
    });
  }
}
