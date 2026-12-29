import {
  Component,
  inject,
  OnInit,
  AfterViewInit,
  OnDestroy,
  signal,
  ViewChild,
  ElementRef,
  effect,
} from '@angular/core';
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
import { CountryService, Governorate } from '../../core/country.service';
import * as L from 'leaflet';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

const TUNIS_CENTER: L.LatLngLiteral = { lat: 36.8065, lng: 10.1815 };
const MAP_ZOOM = 13;

@Component({
  selector: 'app-addresses',
  imports: [ReactiveFormsModule],
  templateUrl: './addresses.html',
  styleUrl: './addresses.scss',
})
export class AddressesComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(UsersApi);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly country = inject(CountryService);

  @ViewChild('mapdiv') mapDiv!: ElementRef<HTMLElement>;

  readonly addresses = signal<UserAddress[]>([]);
  readonly loading = signal(true);
  readonly showForm = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly saving = signal(false);
  readonly busyId = signal<number | null>(null);
  readonly error = signal('');
  readonly formError = signal('');

  // Map state
  readonly mapReady = signal(false);
  readonly markerPosition = signal<L.LatLngLiteral | null>(null);
  private map: L.Map | null = null;
  private marker: L.Marker | null = null;
  private circle: L.Circle | null = null;
  private mapInitialized = false;
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private searchAbortController: AbortController | null = null;

  /** 24 Tunisian governorates, loaded from the Users service (standardized names/ISO codes). */
  readonly governorates = signal<Governorate[]>([]);

  readonly labels: AddressLabel[] = ['HOME', 'WORK', 'OTHER'];
  readonly addressLabels = ADDRESS_LABELS;
  readonly geolocationAvailable = typeof navigator !== 'undefined' && Boolean(navigator.geolocation);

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
    latitude: [null as number | null],
    longitude: [null as number | null],
    accessNotes: ['', [Validators.maxLength(500)]],
  });

  // Nominatim autocomplete state
  readonly searchSuggestions = signal<Array<{ label: string; lat: number; lon: number }>>([]);
  readonly showSuggestions = signal(false);

  constructor() {
    // Re-create the map whenever the form becomes visible (DOM element reappears).
    effect(() => {
      if (this.showForm() && !this.mapInitialized) {
        setTimeout(() => this.initMap(), 0);
      }
    }, { allowSignalWrites: true });
  }

  ngOnInit(): void {
    this.load();
  }

  ngAfterViewInit(): void {}

  ngOnDestroy(): void {
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
    }
    this.searchAbortController?.abort();
    this.destroyMap();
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
    this.country.getTunisianGovernorates().subscribe({
      next: (govs) => this.governorates.set(govs),
      error: () => this.governorates.set([]),
    });
  }

  /* ---------------------------------------------------------------- map */

  private initMap(): void {
    if (!this.mapDiv) {
      return;
    }
    this.destroyMap();
    this.map = L.map(this.mapDiv.nativeElement, { zoomControl: true }).setView(TUNIS_CENTER, MAP_ZOOM);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(this.map);

    const pos = this.form.getRawValue();
    if (pos.latitude != null && pos.longitude != null) {
      this.setMarkerPosition({ lat: pos.latitude, lng: pos.longitude }, true);
      this.map.setView([pos.latitude, pos.longitude], MAP_ZOOM);
    }

    this.map.on('click', (e) => {
      this.setMarkerPosition({ lat: e.latlng.lat, lng: e.latlng.lng }, false);
    });

    this.mapInitialized = true;
    this.mapReady.set(true);
  }

  private destroyMap(): void {
    if (this.map) {
      try {
        this.map.remove();
      } catch {
        /* ignore */
      }
    }
    this.map = null;
    this.marker = null;
    this.circle = null;
    this.mapInitialized = false;
    this.mapReady.set(false);
  }

  private setMarkerPosition(latlng: L.LatLngLiteral, flyTo: boolean): void {
    this.markerPosition.set(latlng);
    this.form.patchValue({ latitude: latlng.lat, longitude: latlng.lng });
    if (!this.map) {
      return;
    }
    if (flyTo) {
      this.map.flyTo([latlng.lat, latlng.lng], MAP_ZOOM);
    }
    if (this.marker) {
      this.marker.setLatLng([latlng.lat, latlng.lng]);
    } else {
      this.marker = L.marker([latlng.lat, latlng.lng], { draggable: true }).addTo(this.map);
      this.marker.on('dragend', () => {
        const m = this.marker!.getLatLng();
        this.setMarkerPosition({ lat: m.lat, lng: m.lng }, false);
      });
    }
    if (this.circle) {
      this.circle.setLatLng([latlng.lat, latlng.lng]);
    } else {
      this.circle = L.circle([latlng.lat, latlng.lng], {
        radius: 40,
        color: '#e03e36',
        fillOpacity: 0.2,
      }).addTo(this.map);
    }
  }

  clearPosition(): void {
    this.markerPosition.set(null);
    this.form.patchValue({ latitude: null, longitude: null });
    if (this.map && this.marker) {
      this.map.removeLayer(this.marker);
      this.marker = null;
    }
    if (this.map && this.circle) {
      this.map.removeLayer(this.circle);
      this.circle = null;
    }
  }

  useCurrentLocation(): void {
    if (!navigator.geolocation) {
      this.toast.info('Geolocation is not supported by your browser.');
      return;
    }
    this.toast.info('Locating…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const latlng = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        this.setMarkerPosition(latlng, true);
        this.toast.success('Location set on the map.');
      },
      () => this.toast.warning('Could not access your location. Pick a point on the map instead.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  /* ---------------------------------------------------------------- nominatim autocomplete */

  onStreetInput(): void {
    const q = this.form.controls.street.value.trim();
    this.showSuggestions.set(false);
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
    }
    this.searchAbortController?.abort();
    if (!q) {
      this.searchSuggestions.set([]);
      return;
    }
    const city = this.form.controls.city.value.trim() || 'Tunis';
    const country = this.form.controls.country.value.trim() || 'Tunisia';
    this.searchTimer = setTimeout(() => {
      this.searchAbortController = new AbortController();
      fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          q + ', ' + city + ', ' + country,
        )}&limit=6&accept-language=en`,
        { signal: this.searchAbortController.signal, headers: { 'Accept-Language': 'en' } },
      )
        .then((r) => r.json())
        .then((data: any[]) => {
          const suggestions = (data || []).map((item) => ({
            label: item.display_name,
            lat: parseFloat(item.lat),
            lon: parseFloat(item.lon),
          }));
          this.searchSuggestions.set(suggestions);
          this.showSuggestions.set(suggestions.length > 0);
        })
        .catch((error: unknown) => {
          if (!(error instanceof DOMException && error.name === 'AbortError')) {
            this.searchSuggestions.set([]);
          }
        });
    }, 350);
  }

  selectSuggestion(item: { label: string; lat: number; lon: number }): void {
    this.form.patchValue({ street: item.label });
    this.setMarkerPosition({ lat: item.lat, lng: item.lon }, true);
    this.showSuggestions.set(false);
    this.searchSuggestions.set([]);
  }

  /* ---------------------------------------------------------------- form actions */

  startAdd(): void {
    this.editingId.set(null);
    this.formError.set('');
    this.searchSuggestions.set([]);
    this.showSuggestions.set(false);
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
      latitude: null,
      longitude: null,
      accessNotes: '',
    });
    this.markerPosition.set(null);
    this.showForm.set(true);
  }

  startEdit(address: UserAddress): void {
    this.editingId.set(address.id);
    this.formError.set('');
    this.searchSuggestions.set([]);
    this.showSuggestions.set(false);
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
      latitude: address.latitude ?? null,
      longitude: address.longitude ?? null,
      accessNotes: address.accessNotes ?? '',
    });
    this.markerPosition.set(
      address.latitude != null && address.longitude != null
        ? { lat: address.latitude, lng: address.longitude }
        : null,
    );
    this.showForm.set(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancel(): void {
    this.showForm.set(false);
    this.editingId.set(null);
    this.formError.set('');
    this.searchSuggestions.set([]);
    this.showSuggestions.set(false);
    this.destroyMap();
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
      latitude: value.latitude ?? null,
      longitude: value.longitude ?? null,
      accessNotes: value.accessNotes.trim() || undefined,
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

  coordsText(address: UserAddress): string {
    if (address.latitude == null || address.longitude == null) {
      return 'No coordinates';
    }
    return `${address.latitude.toFixed(5)}, ${address.longitude.toFixed(5)}`;
  }
}
