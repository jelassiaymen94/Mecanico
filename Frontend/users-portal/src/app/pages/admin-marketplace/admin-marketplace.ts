import { DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminListing, AdminPlatformApi } from '../../core/admin-platform-api.service';
import { ToastService } from '../../core/toast.service';

@Component({
  selector: 'app-admin-marketplace',
  imports: [FormsModule, DecimalPipe],
  templateUrl: './admin-marketplace.html',
})
export class AdminMarketplaceComponent implements OnInit {
  private readonly api = inject(AdminPlatformApi);
  private readonly toast = inject(ToastService);

  readonly listings = signal<AdminListing[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  q = '';
  category = '';
  status = '';

  readonly verifiedCount = computed(() => this.listings().filter((l) => l.status === 'VERIFIED').length);
  readonly pendingCount = computed(
    () => this.listings().filter((l) => l.status === 'PENDING_VERIFICATION').length,
  );

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.listListings(this.q, this.category, this.status).subscribe({
      next: (res) => {
        this.listings.set(res.content ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Could not load listings from marketplace-service.');
      },
    });
  }

  verify(item: AdminListing): void {
    this.api.verifyListing(item.id).subscribe({
      next: () => {
        this.toast.success(`Listing #${item.id} verified`);
        this.load();
      },
      error: () => this.toast.error('Failed to verify listing'),
    });
  }

  reject(item: AdminListing): void {
    this.api.rejectListing(item.id).subscribe({
      next: () => {
        this.toast.success(`Listing #${item.id} rejected`);
        this.load();
      },
      error: () => this.toast.error('Failed to reject listing'),
    });
  }

  remove(item: AdminListing): void {
    if (!confirm(`Delete listing "${item.title}"?`)) return;
    this.api.deleteListing(item.id).subscribe({
      next: () => {
        this.toast.success('Listing deleted');
        this.load();
      },
      error: () => this.toast.error('Failed to delete listing'),
    });
  }
}
