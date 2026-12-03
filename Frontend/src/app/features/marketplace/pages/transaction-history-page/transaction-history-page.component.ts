import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import {
  ORDER_STATUS_LABELS,
  Order,
  OrderStatus,
} from '../../../../core/models/order.model';
import { OrderService } from '../../../../core/services/order.service';
import { apiErrorMessage } from '../../../../core/utils/http-error';

@Component({
  selector: 'app-transaction-history-page',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './transaction-history-page.component.html',
  styleUrl: './transaction-history-page.component.css',
})
export class TransactionHistoryPageComponent implements OnInit {
  private readonly orderService = inject(OrderService);
  private readonly formBuilder = inject(FormBuilder);

  readonly statusOptions = Object.entries(ORDER_STATUS_LABELS) as [OrderStatus, string][];
  readonly orders = signal<Order[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly page = signal(0);
  readonly totalPages = signal(0);
  readonly totalTransactions = signal(0);
  readonly totalSpent = signal(0);

  readonly filters = this.formBuilder.nonNullable.group({
    status: ['' as OrderStatus | ''],
    from: [''],
    to: [''],
  });

  ngOnInit(): void {
    this.loadHistory(0);
  }

  loadHistory(page: number): void {
    this.loading.set(true);
    this.error.set(null);
    const filters = this.filters.getRawValue();

    this.orderService
      .getTransactionHistory({
        status: filters.status || undefined,
        from: filters.from ? new Date(`${filters.from}T00:00:00`).toISOString() : undefined,
        to: filters.to ? new Date(`${filters.to}T23:59:59.999`).toISOString() : undefined,
        page,
        size: 10,
      })
      .subscribe({
        next: (history) => {
          this.orders.set(history.transactions.content);
          this.page.set(history.transactions.page);
          this.totalPages.set(history.transactions.totalPages);
          this.totalTransactions.set(history.totalTransactions);
          this.totalSpent.set(history.totalSpent);
          this.loading.set(false);
        },
        error: (error) => {
          this.error.set(apiErrorMessage(error, "Impossible de charger l'historique des transactions."));
          this.loading.set(false);
        },
      });
  }

  resetFilters(): void {
    this.filters.reset({ status: '', from: '', to: '' });
    this.loadHistory(0);
  }

  statusLabel(status: OrderStatus): string {
    return ORDER_STATUS_LABELS[status];
  }

  formatDate(value: string): string {
    return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(
      new Date(value),
    );
  }

  formatMoney(value: number): string {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'TND' }).format(value);
  }

  previousPage(): void {
    if (this.page() > 0) this.loadHistory(this.page() - 1);
  }

  nextPage(): void {
    if (this.page() + 1 < this.totalPages()) this.loadHistory(this.page() + 1);
  }
}
