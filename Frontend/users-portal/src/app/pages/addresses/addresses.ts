import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth.service';
import { UsersApi } from '../../core/users-api.service';
import { ToastService } from '../../core/toast.service';
import { apiErrorMessage } from '../../core/api-error';
import {
  ADDRESS_LABELS,
  AddressLabel,
  AddressPayload,
  UserAddress,
} from '../../core/models';

@Component({
  selector: 'app-addresses',
  imports: [ReactiveFormsModule],
  templateUrl: './addresses.html',
  styleUrl: './addresses.scss',
})
export class AddressesComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(UsersApi);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly addresses = signal<UserAddress[]>([]);
  readonly loading = signal(true);
  readonly showForm = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly saving = signal(false);
  readonly busyId = signal<number | null>(null);
  readonly error = signal('');
  readonly formError = signal('');

  readonly labels: AddressLabel[] = ['HOME', 'WORK', 'OTHER'];
  readonly addressLabels = ADDRESS_LABELS;

  readonly form = this.fb.nonNullable.group({
    label: ['HOME' as AddressLabel, [Validators.required]],
    fullName: ['', [Validators.maxLength(160)]],
    phone: ['', [Validators.maxLength(30)]],
    street: ['', [Validators.required, Validators.maxLength(255)]],
    city: ['', [Validators.required, Validators.maxLength(100)]],
    governorate: ['', [Validators.maxLength(100)]],
    postalCode: ['', [Validators.maxLength(20)]],
    country: ['Tunisia', [Validators.maxLength(80)]],
    defaultAddress: [false],
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getAddresses().subscribe({
      next: (addresses) => {
        this.addresses.set(addresses);
        this.loading.set(false);
      },
      error: (error) => {
        this.error.set(apiErrorMessage(error, 'Unable to load your addresses.'));
        this.loading.set(false);
      },
    });
  }

  startAdd(): void {
    this.editingId.set(null);
    this.formError.set('');
    this.form.reset({
      label: 'HOME',
      fullName: this.auth.user()?.fullName ?? '',
      phone: this.auth.user()?.phone ?? '',
      street: '',
      city: '',
      governorate: '',
      postalCode: '',
      country: 'Tunisia',
      defaultAddress: this.addresses().length === 0,
    });
    this.showForm.set(true);
  }

  startEdit(address: UserAddress): void {
    this.editingId.set(address.id);
    this.formError.set('');
    this.form.reset({
      label: address.label,
      fullName: address.fullName ?? '',
      phone: address.phone ?? '',
      street: address.street,
      city: address.city,
      governorate: address.governorate ?? '',
      postalCode: address.postalCode ?? '',
      country: address.country ?? 'Tunisia',
      defaultAddress: address.defaultAddress,
    });
    this.showForm.set(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancel(): void {
    this.showForm.set(false);
    this.editingId.set(null);
    this.formError.set('');
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.formError.set('');
    const value = this.form.getRawValue();
    const payload: AddressPayload = {
      label: value.label,
      fullName: value.fullName.trim() || undefined,
      phone: value.phone.trim() || undefined,
      street: value.street.trim(),
      city: value.city.trim(),
      governorate: value.governorate.trim() || undefined,
      postalCode: value.postalCode.trim() || undefined,
      country: value.country.trim() || undefined,
      defaultAddress: value.defaultAddress,
    };
    const id = this.editingId();
    const request = id ? this.api.updateAddress(id, payload) : this.api.addAddress(payload);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(id ? 'Address updated.' : 'Address added.');
        this.cancel();
        this.load();
      },
      error: (error) => {
        this.saving.set(false);
        this.formError.set(apiErrorMessage(error, 'Unable to save this address.'));
      },
    });
  }

  setDefault(address: UserAddress): void {
    this.busyId.set(address.id);
    this.api.setDefaultAddress(address.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.success('Default address updated.');
        this.load();
      },
      error: (error) => {
        this.busyId.set(null);
        this.toast.error(apiErrorMessage(error));
      },
    });
  }

  remove(address: UserAddress): void {
    if (!window.confirm(`Delete the ${this.addressLabels[address.label]} address in ${address.city}?`)) {
      return;
    }
    this.busyId.set(address.id);
    this.api.deleteAddress(address.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.success('Address deleted.');
        this.load();
      },
      error: (error) => {
        this.busyId.set(null);
        this.toast.error(apiErrorMessage(error));
      },
    });
  }

  iconFor(label: AddressLabel): string {
    return label === 'WORK' ? 'bi-briefcase' : label === 'HOME' ? 'bi-house-door' : 'bi-geo-alt';
  }
}
