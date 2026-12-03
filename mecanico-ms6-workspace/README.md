# MECANICO — Plateforme d'Assistance Routière Géolocalisée
## Semaine 5 : Architecture Distribuée (Eureka + Spring Cloud Gateway + MS6 Billing & Payment Service + Dual-Space Angular Frontend)
> Conforme aux standards d'ingénierie logicielle distribuée **ESPRIT MT-41**.

---

## 1. Vue d'Ensemble de l'Architecture & Espaces Web

L'application web propose désormais une séparation professionnelle complète en deux espaces :
1. **Front-Office (Site Public Conducteur / Client)** :
   - 🏠 **Accueil (`/` ou `/home`)** : Page d'accueil moderne avec Hero banner d'assistance 24/7, centre d'urgence SOS interactif, métriques clés, étapes de dépannage et avis.
   - 🚗 **Nos Services (`/services`)** : Catalogue complet des 5 prestations (Remorquage plateau, Mécanique & batterie, Livraison carburant, Recharge mobile VE, Gardiennage) avec détails techniques, délais et tarifs officiels.
   - ⚡ **Devis & Pass (`/billing/quotes`)** : Simulateur de devis kilométrique interactif (2.50 TND/km) et souscription aux formules **Roadside Pass** (FREE, SILVER -5%, GOLD -15%).
   - 📄 **Mes Factures (`/billing/invoices`)** : Espace personnel conducteur avec filtres par statut, consultation du reçu fiscal détaillé et paiement en ligne.
2. **Back-Office (Espace Atelier / Administration Garage — `/admin`)** :
   - 📊 **Tableau de Bord Central (`/admin/dashboard`)** : Vue d'ensemble avec KPIs financiers plateforme (volume brut, commissions 10%, net prestataires), statut de santé en direct des microservices distribués et dernières transactions.
   - 📄 **Gestion des Factures (`/admin/invoices`)** : Registre comptable centralisé de toutes les factures émises, barre de recherche, filtres et boutons d'action d'état (*Valider Paiement*, *Annuler*, *Rembourser*).
   - ⚡ **Devis Atelier Émis (`/admin/quotes`)** : Historique et suivi de validité temporelle de tous les devis avec conversion en facture en 1 clic.
   - 💰 **Revenus & Commissions (`/billing/revenue`)** : Répartition des flux 90% prestataire / 10% plateforme et virement par intervention.

---

## 2. Ports & Endpoints du Système

| Service | Port | Rôle & Documentation |
| :--- | :--- | :--- |
| **Eureka Discovery Server** | `8761` | Tableau de bord de découverte : `http://localhost:8761` |
| **Spring Cloud API Gateway** | `8080` | Point d'entrée unique & Routage CORS : `http://localhost:8080/billing/...` |
| **MS6 Billing Service** | `8086` | Microservice facturation (Swagger UI : `http://localhost:8086/swagger-ui.html`) |
| **H2 Database Console** | `8086` | Base de données en mémoire : `http://localhost:8086/h2-console` (`jdbc:h2:mem:mecanico_billing_db`) |
| **Frontend Angular (Front & Back Office)** | `4200` | Application Web : `http://localhost:4200` |

---

## 3. URLs Directes de Navigation

### Front-Office (Espace Public & Conducteur)
- **Page d'Accueil :** [http://localhost:4200/](http://localhost:4200/)
- **Nos Services d'Assistance :** [http://localhost:4200/services](http://localhost:4200/services)
- **Simulateur de Devis & Pass :** [http://localhost:4200/billing/quotes](http://localhost:4200/billing/quotes)
- **Mes Factures Conducteur :** [http://localhost:4200/billing/invoices](http://localhost:4200/billing/invoices)

### Back-Office (Espace Atelier & Administration)
- **Tableau de Bord Central :** [http://localhost:4200/admin/dashboard](http://localhost:4200/admin/dashboard)
- **Gestion de Toutes les Factures :** [http://localhost:4200/admin/invoices](http://localhost:4200/admin/invoices)
- **Devis Atelier Émis :** [http://localhost:4200/admin/quotes](http://localhost:4200/admin/quotes)
- **Revenus & Commissions 10% :** [http://localhost:4200/billing/revenue](http://localhost:4200/billing/revenue)

---

## 4. Démarrage et Contrôle

Pour redémarrer l'ensemble des 4 services à tout moment :
```powershell
cd mecanico-ms6-workspace
.\start-all.ps1
```
*(ou double-cliquez sur `start-all.bat` sous Windows)*
