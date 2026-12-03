import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AdminPlatformApi,
  AdminProvider,
  AdminServiceRequest,
} from '../../core/admin-platform-api.service';
import { ToastService } from '../../core/toast.service';

@Component({
  selector: 'app-admin-requests',
  imports: [FormsModule],
  templateUrl: './admin-requests.html',
})
export class AdminRequestsComponent implements OnInit {
  private readonly api = inject(AdminPlatformApi);
  private readonly toast = inject(ToastService);

  readonly requests = signal<AdminServiceRequest[]>([]);
  readonly providers = signal<AdminProvider[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');

  readonly assignModalOpen = signal(false);
  readonly assigningRequest = signal<AdminServiceRequest | null>(null);
  selectedProviderId = 0;

  category = '';
  status = '';

  readonly providerMap = computed(() => {
    const map = new Map<number, string>();
    for (const p of this.providers()) map.set(p.id, p.name);
    return map;
  });

  readonly inProgressCount = computed(
    () =>
      this.requests().filter(
        (r) => r.status === 'IN_PROGRESS' || r.status === 'ASSIGNED' || r.status === 'MATCHING',
      ).length,
  );
  readonly completedCount = computed(
    () => this.requests().filter((r) => r.status === 'COMPLETED').length,
  );

  ngOnInit(): void {
    this.load();
    this.api.listProviders().subscribe({
      next: (list) => {
        this.providers.set(list ?? []);
        if (list?.length) this.selectedProviderId = list[0].id;
      },
      error: () => undefined,
    });
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.listRequests(this.category, this.status).subscribe({
      next: (res) => {
        this.requests.set(res.content ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Could not load requests from request-service.');
      },
    });
  }

  transition(req: AdminServiceRequest, nextStatus: string): void {
    this.api.changeRequestStatus(req.id, nextStatus).subscribe({
      next: () => {
        this.toast.success(`Request #${req.id} moved to ${nextStatus}`);
        this.load();
      },
      error: () => {
        this.toast.error('Status transition not allowed');
        this.load();
      },
    });
  }

  openAssignModal(req: AdminServiceRequest): void {
    this.assigningRequest.set(req);
    if (req.providerId) {
      this.selectedProviderId = req.providerId;
    } else if (this.providers().length && !this.selectedProviderId) {
      this.selectedProviderId = this.providers()[0].id;
    }
    this.assignModalOpen.set(true);
  }

  confirmAssign(): void {
    const req = this.assigningRequest();
    if (!req || !this.selectedProviderId) return;
    this.saving.set(true);
    this.api.assignRequestProvider(req.id, Number(this.selectedProviderId)).subscribe({
      next: () => {
        this.saving.set(false);
        this.assignModalOpen.set(false);
        this.toast.success(`Provider assigned to request #${req.id}`);
        this.load();
      },
      error: () => {
        this.saving.set(false);
        this.toast.error('Cannot assign provider for this status');
      },
    });
  }

  remove(req: AdminServiceRequest): void {
    if (!confirm(`Cancel request #${req.id}?`)) return;
    this.api.deleteRequest(req.id).subscribe({
      next: () => {
        this.toast.success(`Request #${req.id} cancelled`);
        this.load();
      },
      error: () => this.toast.error('Cancellation not allowed for this status'),
    });
  }
}
