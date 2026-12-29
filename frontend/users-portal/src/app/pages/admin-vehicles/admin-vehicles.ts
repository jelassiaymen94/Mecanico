import { DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminPlatformApi, AdminVehicle } from '../../core/admin-platform-api.service';
import { ToastService } from '../../core/toast.service';

@Component({
  selector: 'app-admin-vehicles',
  imports: [FormsModule, DecimalPipe],
  templateUrl: './admin-vehicles.html',
})
export class AdminVehiclesComponent implements OnInit {
  private readonly api = inject(AdminPlatformApi);
  private readonly toast = inject(ToastService);

  readonly vehicles = signal<AdminVehicle[]>([]);
  readonly loading = signal(true);
  readonly scanning = signal(false);
  readonly error = signal('');

  search = '';
  status = '';

  readonly activeCount = computed(() => this.vehicles().filter((v) => v.status === 'ACTIVE').length);
  readonly avgScore = computed(() => {
    const list = this.vehicles();
    if (!list.length) return 0;
    return Math.round(list.reduce((s, v) => s + (v.healthScore ?? 0), 0) / list.length);
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.listVehicles(this.search, this.status).subscribe({
      next: (res) => {
        this.vehicles.set(res.content ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Could not load vehicles from vehicle-passport-service.');
      },
    });
  }

  runScan(): void {
    this.scanning.set(true);
    this.api.runVehicleReminderScan().subscribe({
      next: () => {
        this.scanning.set(false);
        this.toast.success('Reminder & document expiry scan completed');
      },
      error: () => {
        this.scanning.set(false);
        this.toast.error('Failed to trigger scan');
      },
    });
  }

  remove(v: AdminVehicle): void {
    if (!confirm(`Delete vehicle ${v.plate}?`)) return;
    this.api.deleteVehicle(v.id).subscribe({
      next: () => {
        this.toast.success(`${v.plate} deleted`);
        this.load();
      },
      error: () => this.toast.error('Failed to delete vehicle'),
    });
  }
}
