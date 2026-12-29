import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';
import { DispatchProvider, GeoPoint } from '../../models/dispatch.models';

@Component({
  selector: 'app-dispatch-map',
  standalone: true,
  template: `<div #mapContainer class="map-container" aria-label="Carte des dépanneurs"></div>`,
  styleUrl: './dispatch-map.component.css',
})
export class DispatchMapComponent implements AfterViewInit, OnDestroy {
  readonly pickup = input.required<GeoPoint>();
  readonly providers = input<DispatchProvider[]>([]);
  readonly selectedProvider = input<DispatchProvider | null>(null);
  readonly assignedProvider = input<DispatchProvider | null>(null);
  readonly trackingPosition = input<GeoPoint | null>(null);
  /** Road geometry (provider -> pickup) previewed for the selected provider. */
  readonly previewRoute = input<GeoPoint[]>([]);
  /** Road geometry stored on the assignment, followed by the moving marker. */
  readonly assignedRoute = input<GeoPoint[]>([]);
  readonly providerSelected = output<DispatchProvider>();

  private readonly mapContainer = viewChild.required<ElementRef<HTMLDivElement>>('mapContainer');
  private readonly resizeObserver = new ResizeObserver(() => this.map?.invalidateSize());

  private map: L.Map | null = null;
  private providerLayer: L.LayerGroup | null = null;
  private pickupLayer: L.LayerGroup | null = null;
  private trackingLayer: L.LayerGroup | null = null;
  private hasFitted = false;
  private lastPickupKey = '';

  constructor() {
    effect(() => {
      this.pickup();
      this.providers();
      this.selectedProvider();
      this.assignedProvider();
      this.trackingPosition();
      this.previewRoute();
      this.assignedRoute();

      if (this.map) {
        this.render();
      }
    });
  }

  ngAfterViewInit(): void {
    const container = this.mapContainer().nativeElement;
    const pickup = this.pickup();

    this.map = L.map(container, {
      scrollWheelZoom: false,
      zoomControl: true,
    }).setView([pickup.lat, pickup.lng], 13);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(this.map);

    this.providerLayer = L.layerGroup().addTo(this.map);
    this.pickupLayer = L.layerGroup().addTo(this.map);
    this.trackingLayer = L.layerGroup().addTo(this.map);

    this.render();
    this.resizeObserver.observe(container);
    window.setTimeout(() => this.map?.invalidateSize(), 0);
  }

  ngOnDestroy(): void {
    this.resizeObserver.disconnect();
    this.map?.remove();
  }

  private render(): void {
    if (!this.map || !this.providerLayer || !this.pickupLayer || !this.trackingLayer) {
      return;
    }

    const pickup = this.pickup();
    const providers = this.providers();
    const selected = this.selectedProvider();
    const assigned = this.assignedProvider();
    const tracking = this.trackingPosition();
    const previewRoute = this.previewRoute();
    const assignedRoute = this.assignedRoute();

    this.providerLayer.clearLayers();
    this.pickupLayer.clearLayers();
    this.trackingLayer.clearLayers();

    L.circleMarker([pickup.lat, pickup.lng], {
      radius: 12,
      color: '#9a3412',
      fillColor: '#f97316',
      fillOpacity: 1,
      weight: 3,
    })
      .bindPopup('<strong>Point de prise en charge</strong>')
      .addTo(this.pickupLayer);

    for (const provider of providers) {
      if (assigned?.id === provider.id && tracking) {
        continue;
      }

      const isSelected = selected?.id === provider.id;
      const marker = L.circleMarker([provider.position.lat, provider.position.lng], {
        radius: isSelected ? 12 : 9,
        color: isSelected ? '#0f766e' : '#0d9488',
        fillColor: isSelected ? '#14b8a6' : '#5eead4',
        fillOpacity: 0.9,
        weight: isSelected ? 3 : 2,
      });

      marker.bindPopup(
        `<strong>${this.escapeHtml(provider.name)}</strong><br>` +
          `${this.escapeHtml(provider.vehicle)}<br>` +
          `${provider.distanceKm.toFixed(1)} km · ${provider.etaMinutes} min`,
      );
      marker.on('click', () => this.providerSelected.emit(provider));
      marker.addTo(this.providerLayer);
    }

    if (selected) {
      if (previewRoute.length >= 2) {
        // Real road route (OSRM geometry) between the selected provider and the pickup point.
        L.polyline(this.toLatLngs(previewRoute), {
          color: '#0f766e',
          weight: 5,
          opacity: 0.85,
        }).addTo(this.trackingLayer);
      } else {
        // Fallback while the preview is loading or when routing is unavailable.
        L.polyline(
          [
            [selected.position.lat, selected.position.lng],
            [pickup.lat, pickup.lng],
          ],
          {
            color: '#0f766e',
            weight: 3,
            dashArray: '7 8',
            opacity: 0.75,
          },
        ).addTo(this.trackingLayer);
      }
    }

    if (assigned && tracking) {
      if (assignedRoute.length >= 2) {
        // Full road route as a soft underlay, travelled part stays pale.
        L.polyline(this.toLatLngs(assignedRoute), {
          color: '#fdba74',
          weight: 7,
          opacity: 0.6,
        }).addTo(this.trackingLayer);

        // Remaining part of the polyline from the current position to the pickup point.
        const remaining = this.remainingRoute(assignedRoute, tracking);
        if (remaining.length >= 2) {
          L.polyline(remaining, {
            color: '#f97316',
            weight: 4,
            opacity: 0.95,
          }).addTo(this.trackingLayer);
        }
      } else {
        // Legacy assignment without stored geometry: straight dashed line.
        L.polyline(
          [
            [tracking.lat, tracking.lng],
            [pickup.lat, pickup.lng],
          ],
          {
            color: '#f97316',
            weight: 4,
            dashArray: '6 8',
            opacity: 0.85,
          },
        ).addTo(this.trackingLayer);
      }

      L.circleMarker([tracking.lat, tracking.lng], {
        radius: 12,
        color: '#9a3412',
        fillColor: '#fbbf24',
        fillOpacity: 1,
        weight: 3,
      })
        .bindPopup(
          `<strong>${this.escapeHtml(assigned.name)}</strong><br>En route vers vous`,
        )
        .addTo(this.trackingLayer);
    }

    const pickupKey = `${pickup.lat},${pickup.lng}`;
    if (!this.hasFitted || pickupKey !== this.lastPickupKey) {
      const points: L.LatLngExpression[] = [[pickup.lat, pickup.lng]];

      for (const provider of providers) {
        points.push([provider.position.lat, provider.position.lng]);
      }

      if (points.length > 1) {
        this.map.fitBounds(L.latLngBounds(points).pad(0.2));
      } else {
        this.map.setView([pickup.lat, pickup.lng], 14);
      }

      this.hasFitted = true;
      this.lastPickupKey = pickupKey;
    }
  }

  private toLatLngs(points: GeoPoint[]): L.LatLngExpression[] {
    return points.map((point) => [point.lat, point.lng]);
  }

  /**
   * Keeps the part of the route that is still ahead of the moving marker.
   * The marker is moved by the backend along the same polyline, so the nearest
   * segment gives the portion already travelled.
   */
  private remainingRoute(route: GeoPoint[], current: GeoPoint): L.LatLngExpression[] {
    if (route.length < 2) {
      return [];
    }

    let bestIndex = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let index = 0; index < route.length - 1; index++) {
      const distance = this.distanceToSegment(current, route[index], route[index + 1]);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = index;
      }
    }

    const remaining: L.LatLngExpression[] = [[current.lat, current.lng]];
    for (let index = bestIndex + 1; index < route.length; index++) {
      remaining.push([route[index].lat, route[index].lng]);
    }
    return remaining;
  }

  /** Distance from a point to a segment in a local planar approximation (degrees). */
  private distanceToSegment(point: GeoPoint, start: GeoPoint, end: GeoPoint): number {
    const scale = Math.cos((start.lat * Math.PI) / 180);
    const px = point.lng * scale;
    const py = point.lat;
    const sx = start.lng * scale;
    const sy = start.lat;
    const ex = end.lng * scale;
    const ey = end.lat;

    const dx = ex - sx;
    const dy = ey - sy;
    const lengthSquared = dx * dx + dy * dy;
    const ratio =
      lengthSquared === 0
        ? 0
        : Math.max(0, Math.min(1, ((px - sx) * dx + (py - sy) * dy) / lengthSquared));
    const closestX = sx + ratio * dx;
    const closestY = sy + ratio * dy;

    return Math.hypot(px - closestX, py - closestY);
  }

  private escapeHtml(value: string): string {
    const replacements: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;',
    };

    return value.replace(/[&<>"']/g, (character) => replacements[character] ?? character);
  }
}
