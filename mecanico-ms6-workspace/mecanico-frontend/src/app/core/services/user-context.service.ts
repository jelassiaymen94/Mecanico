import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface ClientProfile {
  id: number;
  name: string;
  tierLabel: string;
  displayLabel: string;
}

export interface GarageProfile {
  id: number;
  name: string;
}

@Injectable({
  providedIn: 'root'
})
export class UserContextService {
  readonly clients: ClientProfile[] = [
    { id: 1, name: 'Ahmed Ben Ali', tierLabel: 'Pass Gold', displayLabel: 'Ahmed Ben Ali (Pass Gold)' },
    { id: 2, name: 'Sami Ben Ali', tierLabel: 'Standard', displayLabel: 'Sami Ben Ali (Standard)' }
  ];

  readonly garages: GarageProfile[] = [
    { id: 101, name: 'Garage Express Tunis — Charguia 2' },
    { id: 102, name: 'SOS Remorquage Ariana — Ariana Ville' }
  ];

  readonly selectedClientId$ = new BehaviorSubject<number>(1);
  readonly selectedProviderId$ = new BehaviorSubject<number>(101);

  get selectedClientId(): number {
    return this.selectedClientId$.value;
  }

  get selectedProviderId(): number {
    return this.selectedProviderId$.value;
  }

  setClientId(clientId: number): void {
    this.selectedClientId$.next(Number(clientId));
  }

  setProviderId(providerId: number): void {
    this.selectedProviderId$.next(Number(providerId));
  }

  getClientName(clientId?: number | null): string {
    const found = this.clients.find(c => c.id === clientId);
    return found ? found.name : 'Conducteur MECANICO';
  }

  getGarageName(providerId?: number | null): string {
    const found = this.garages.find(g => g.id === providerId);
    return found ? found.name : 'Garage Partenaire Agréé';
  }
}
