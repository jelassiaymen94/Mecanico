import { DecimalPipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription, switchMap } from 'rxjs';
import { apiErrorMessage } from '../../../../core/utils/http-error';
import { environment } from '../../../../../environments/environment';
import { DispatchMapComponent } from '../../components/dispatch-map/dispatch-map.component';
import { DispatchRequestFormComponent } from '../../components/dispatch-request-form/dispatch-request-form.component';
import { ProviderCardComponent } from '../../components/provider-card/provider-card.component';
import {
  DispatchPhase,
  DispatchProvider,
  DispatchRequest,
  GeoPoint,
  PICKUP_POINTS,
  SERVICE_TYPE_LABELS,
  TrackingUpdateApi,
} from '../../models/dispatch.models';
import { DispatchService } from '../../services/dispatch.service';

@Component({
  selector: 'app-dispatch-page',
  standalone: true,
  imports: [
    DecimalPipe,
    DispatchMapComponent,
    DispatchRequestFormComponent,
    ProviderCardComponent,
  ],
  templateUrl: './dispatch-page.component.html',
  styleUrl: './dispatch-page.component.css',
})
export class DispatchPageComponent implements OnInit, OnDestroy {
  private readonly dispatchService = inject(DispatchService);
  private readonly destroyRef = inject(DestroyRef);

  readonly defaultPickup = PICKUP_POINTS[0];

  readonly pickup = signal<GeoPoint>({
    lat: this.defaultPickup.lat,
    lng: this.defaultPickup.lng,
  });
  readonly request = signal<DispatchRequest | null>(null);
  readonly providers = signal<DispatchProvider[]>([]);
  readonly selectedProvider = signal<DispatchProvider | null>(null);
  readonly assignedProvider = signal<DispatchProvider | null>(null);
  readonly trackingPosition = signal<GeoPoint | null>(null);
  readonly trackingProgress = signal(0);
  readonly trackingEta = signal<number | null>(null);
  readonly previewRoute = signal<GeoPoint[]>([]);
  readonly previewRouteSource = signal<string | null>(null);
  readonly assignedRoute = signal<GeoPoint[]>([]);
  readonly routingSource = signal<string | null>(null);
  readonly activeRequestId = signal<number | null>(null);
  readonly phase = signal<DispatchPhase>('idle');
  readonly loadingProviders = signal(false);
  readonly assigning = signal(false);
  readonly error = signal<string | null>(null);

  readonly serviceLabel = computed(() => {
    const request = this.request();
    return request ? SERVICE_TYPE_LABELS[request.serviceType] : 'Assistance routière';
  });

  readonly phaseLabel = computed(() => {
    switch (this.phase()) {
      case 'searching':
        return 'Recherche de dépanneurs';
      case 'providers':
        return 'Dépanneurs disponibles';
      case 'tracking':
        return 'Dépanneur en route';
      case 'arrived':
        return 'Dépanneur sur place';
      default:
        return 'Prêt pour une demande';
    }
  });

  readonly progress = computed(() => {
    switch (this.phase()) {
      case 'providers':
        return 30;
      case 'tracking':
        return this.trackingProgress();
      case 'arrived':
        return 100;
      default:
        return 0;
    }
  });

  readonly remainingEta = computed(
    () => this.trackingEta() ?? this.assignedProvider()?.etaMinutes ?? 0,
  );

  private trackingSubscription?: Subscription;

  ngOnInit(): void {
    this.loadProviders(this.defaultPickup, false);
  }

  ngOnDestroy(): void {
    this.stopTracking();
  }

  handleRequest(request: DispatchRequest): void {
    if (this.phase() !== 'idle') {
      return;
    }

    this.stopTracking();
    this.request.set(request);
    this.pickup.set({
      lat: request.pickup.lat,
      lng: request.pickup.lng,
    });
    this.selectedProvider.set(null);
    this.assignedProvider.set(null);
    this.trackingPosition.set(null);
    this.trackingProgress.set(0);
    this.trackingEta.set(null);
    this.previewRoute.set([]);
    this.previewRouteSource.set(null);
    this.assignedRoute.set([]);
    this.routingSource.set(null);
    this.activeRequestId.set(null);
    this.providers.set([]);
    this.phase.set('searching');
    this.error.set(null);

    this.dispatchService
      .createServiceRequest(request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (created) => {
          this.activeRequestId.set(created.id);
          this.loadProviders(this.pickup(), true);
        },
        error: (error) => {
          this.error.set(
            apiErrorMessage(
              error,
              'Impossible de créer la demande de dépannage.',
              environment.dispatchApiBaseUrl,
            ),
          );
          this.phase.set('idle');
        },
      });
  }

  selectProvider(provider: DispatchProvider): void {
    if (this.phase() !== 'providers') {
      return;
    }

    if (this.selectedProvider()?.id === provider.id) {
      return;
    }

    this.selectedProvider.set(provider);
    this.previewRoute.set([]);
    this.previewRouteSource.set(null);

    // Preview the real road route the provider would follow (OSRM, straight-line fallback).
    this.dispatchService
      .getRoutePreview(provider.id, this.pickup())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (preview) => {
          if (this.selectedProvider()?.id !== provider.id) {
            return;
          }
          this.previewRoute.set(
            preview.points.map((point) => ({ lat: point.lat, lng: point.lng })),
          );
          this.previewRouteSource.set(preview.source);
        },
        error: () => {
          // Keep the straight dashed line as visual fallback.
          if (this.selectedProvider()?.id === provider.id) {
            this.previewRoute.set([]);
            this.previewRouteSource.set(null);
          }
        },
      });
  }

  confirmProvider(): void {
    const provider = this.selectedProvider();
    const requestId = this.activeRequestId();

    if (!provider || !requestId || this.phase() !== 'providers' || this.assigning()) {
      return;
    }

    this.assigning.set(true);
    this.error.set(null);

    this.dispatchService
      .assignProvider(requestId, provider.id)
      .pipe(
        switchMap((response) => {
          const assignment = response.assignment;
          if (!assignment) {
            throw new Error('Assignment missing from dispatch response');
          }

          const assigned: DispatchProvider = {
            ...provider,
            distanceKm: assignment.distanceKm,
            etaMinutes: assignment.etaMinutes,
            position: {
              lat: assignment.currentLat,
              lng: assignment.currentLng,
            },
          };

          this.assignedProvider.set(assigned);
          this.trackingPosition.set({
            lat: assignment.currentLat,
            lng: assignment.currentLng,
          });
          this.trackingProgress.set(assignment.progressPercent);
          this.trackingEta.set(assignment.etaMinutes);
          this.assignedRoute.set(
            (assignment.route ?? []).map((point) => ({ lat: point.lat, lng: point.lng })),
          );
          this.routingSource.set(assignment.routingSource);
          this.previewRoute.set([]);
          this.previewRouteSource.set(null);

          return this.dispatchService.startServiceRequest(requestId);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.assigning.set(false);
          this.phase.set('tracking');
          this.startLiveTracking(requestId);
        },
        error: (error) => {
          this.assigning.set(false);
          this.error.set(
            apiErrorMessage(
              error,
              'Impossible d’assigner ce dépanneur.',
              environment.dispatchApiBaseUrl,
            ),
          );
        },
      });
  }

  reset(): void {
    this.stopTracking();

    this.request.set(null);
    this.selectedProvider.set(null);
    this.assignedProvider.set(null);
    this.trackingPosition.set(null);
    this.trackingProgress.set(0);
    this.trackingEta.set(null);
    this.previewRoute.set([]);
    this.previewRouteSource.set(null);
    this.assignedRoute.set([]);
    this.routingSource.set(null);
    this.phase.set('idle');
    this.assigning.set(false);
    this.pickup.set({
      lat: this.defaultPickup.lat,
      lng: this.defaultPickup.lng,
    });
    this.providers.set([]);
    this.error.set(null);

    this.cancelActiveRequest(() => this.loadProviders(this.defaultPickup, false));
  }

  private loadProviders(pickup: GeoPoint, searching: boolean): void {
    this.loadingProviders.set(true);
    this.error.set(null);

    if (searching) {
      this.phase.set('searching');
    }

    this.dispatchService
      .getNearbyProviders(pickup)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (providers) => {
          this.providers.set(providers);
          this.loadingProviders.set(false);

          if (searching) {
            if (providers.length > 0) {
              this.phase.set('providers');
            } else {
              this.cancelActiveRequest();
              this.phase.set('idle');
              this.error.set('Aucun dépanneur disponible pour le moment. Réessaie dans quelques instants.');
            }
          }
        },
        error: (error) => {
          this.error.set(
            apiErrorMessage(
              error,
              'Impossible de charger les dépanneurs.',
              environment.dispatchApiBaseUrl,
            ),
          );
          this.loadingProviders.set(false);

          if (searching) {
            this.cancelActiveRequest();
            this.phase.set('idle');
          }
        },
      });
  }

  private startLiveTracking(requestId: number): void {
    this.stopTracking();

    this.trackingSubscription = this.dispatchService
      .trackServiceRequest(requestId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (update) => this.handleTrackingUpdate(update),
        error: () => {
          this.error.set(
            `Le suivi en direct est interrompu. Vérifie que dispatch-service est démarré et joignable via ${environment.dispatchApiBaseUrl}.`,
          );
        },
      });
  }

  private handleTrackingUpdate(update: TrackingUpdateApi): void {
    this.trackingPosition.set({
      lat: update.latitude,
      lng: update.longitude,
    });
    this.trackingProgress.set(update.progressPercent);
    this.trackingEta.set(update.etaMinutes);

    if (update.requestStatus === 'ARRIVED') {
      this.phase.set('arrived');
      this.stopTracking();
      return;
    }

    if (update.requestStatus === 'CANCELLED' || update.requestStatus === 'COMPLETED') {
      this.error.set('La demande a été clôturée.');
      this.stopTracking();
    }
  }

  private cancelActiveRequest(onDone?: () => void): void {
    const requestId = this.activeRequestId();
    this.activeRequestId.set(null);

    if (!requestId) {
      onDone?.();
      return;
    }

    this.dispatchService
      .cancelServiceRequest(requestId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => onDone?.(),
        error: () => {
          // The request may already be completed; resetting the UI is still safe.
          onDone?.();
        },
      });
  }

  private stopTracking(): void {
    this.trackingSubscription?.unsubscribe();
    this.trackingSubscription = undefined;
  }
}
