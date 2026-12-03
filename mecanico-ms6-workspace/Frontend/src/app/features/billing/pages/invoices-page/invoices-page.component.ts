import { Component } from '@angular/core';
import { InvoiceLedgerComponent } from '../invoice-ledger/invoice-ledger.component';

@Component({
  selector: 'app-invoices-page',
  standalone: true,
  imports: [InvoiceLedgerComponent],
  template: `<app-invoice-ledger></app-invoice-ledger>`
})
export class InvoicesPageComponent {}
