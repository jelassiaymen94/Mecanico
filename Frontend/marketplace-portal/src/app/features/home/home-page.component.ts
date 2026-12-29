import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

type SpotlightKey = 'passport' | 'marketplace' | 'dispatch' | 'fleet';

interface PlatformModule {
  tag: string;
  name: string;
  description: string;
  ctaLabel: string;
  featured?: boolean;
  route?: string;
  href?: string;
}

interface SpotlightTab {
  key: SpotlightKey;
  label: string;
  title: string;
  description: string;
  ctaLabel: string;
  route?: string;
  href?: string;
}

@Component({
  selector: 'app-home-page',
  imports: [RouterLink],
  templateUrl: './home-page.component.html',
  styleUrl: './home-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePageComponent {
  readonly activeTab = signal<SpotlightKey>('passport');

  readonly tickerItems: string[] = [
    'Carnet d’entretien numérique',
    'Score de santé 0–100',
    'Pièces OEM & occasion',
    'Dépannage GPS en direct',
    'Gestion de flotte & conducteurs',
    'Alertes échéances & contrôle technique',
  ];

  readonly spotlightTabs: SpotlightTab[] = [
    {
      key: 'passport',
      label: 'Passeport Santé',
      title: 'Score de santé en temps réel',
      description:
        'Suivez l’état mécanique de chaque véhicule grâce à un indice 0–100 calculé sur l’âge, le kilométrage, l’historique d’entretien et les échéances administratives.',
      ctaLabel: 'Ouvrir Vehicle Passport',
      href: 'http://localhost:4201',
    },
    {
      key: 'marketplace',
      label: 'Marketplace Pièces',
      title: 'Pièces performance & OEM vérifiées',
      description:
        'Parcourez les annonces de moteurs, freinage, suspension et accessoires neufs ou d’occasion, filtrez par ville et commandez en direct.',
      ctaLabel: 'Explorer le Marketplace',
      route: '/marketplace',
    },
    {
      key: 'dispatch',
      label: 'Dépannage GPS',
      title: 'Suivi du dépanneur sur carte live',
      description:
        'Localisez votre véhicule en panne, sélectionnez le dépanneur disponible le plus proche et suivez son approche en direct avec ETA estimé.',
      ctaLabel: 'Demander un dépannage',
      route: '/dispatch',
    },
    {
      key: 'fleet',
      label: 'Espace Flotte',
      title: 'Un compte unique pour toute l’équipe',
      description:
        'Conducteurs, gestionnaires de flotte, prestataires et administrateurs disposent d’un accès dédié avec gestion des profils et adresses.',
      ctaLabel: 'Gérer mon profil',
      route: '/profile',
    },
  ];

  readonly modules: PlatformModule[] = [
    {
      tag: 'Suivi Véhicule',
      name: 'Vehicle Passport',
      description:
        'Carnet de bord complet : historique d’entretien, documents administratifs, rappels 10 000 km et score de santé déterministe.',
      ctaLabel: 'Accéder au garage',
      featured: true,
      href: 'http://localhost:4201',
    },
    {
      tag: 'Pièces Certifiées',
      name: 'Marketplace Auto',
      description:
        'Catalogue de pièces mécaniques, moteurs, freinage et accessoires neufs ou d’occasion avec commande directe.',
      ctaLabel: 'Explorer le catalogue',
      route: '/marketplace',
    },
    {
      tag: 'Assistance 24/7',
      name: 'Dépannage & Suivi Live',
      description:
        'Demande d’intervention immédiate, matching avec les dépanneurs proches et suivi sur carte en direct.',
      ctaLabel: 'Demander un dépannage',
      route: '/dispatch',
    },
    {
      tag: 'Espace Personnel',
      name: 'Mon Profil & Adresses',
      description:
        'Gérez vos informations personnelles, votre sécurité et vos adresses de livraison ou d’intervention.',
      ctaLabel: 'Ouvrir mon profil',
      route: '/profile',
    },
    {
      tag: 'Qualité & Confiance',
      name: 'Avis & Évaluations',
      description:
        'Consultez les notes vérifiées des prestataires, publiez vos avis après intervention et suivez les réponses.',
      ctaLabel: 'Voir les avis',
      route: '/reviews',
    },
  ];

  selectTab(key: SpotlightKey): void {
    this.activeTab.set(key);
  }

  currentSpotlight(): SpotlightTab {
    return this.spotlightTabs.find((t) => t.key === this.activeTab()) ?? this.spotlightTabs[0];
  }
}
