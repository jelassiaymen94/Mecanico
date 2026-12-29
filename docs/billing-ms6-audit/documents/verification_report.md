# MS6 (`billing-service`) End-to-End Verification Report

**Date:** 2026-12-29  
**Workspace:** `Mecanico-Auth-Fleet-MS1`  
**Service:** `Backend/billing-service` (MS6)  

---

## 1. Environment & Service Ports

| Service | Configured Port | Eureka Service ID | Status |
| --- | --- | --- | --- |
| **MySQL (WAMP 8.4.7)** | `3306` | — | **PASS** (`LISTENING`, all 6 SQL dumps imported, `mecanico` user configured with `caching_sha2_password`) |
| **Eureka Server** | `8761` | — | **PASS** (`HTTP 200` on `http://localhost:8761`) |
| **API Gateway** | `8084` | `MECANICO-API-GATEWAY` | **PASS** (`UP` in Eureka; port `8080` is reserved by Oracle TNSLSNR on this machine) |
| **Billing Service (MS6)** | `8087` | `BILLING-SERVICE` | **PASS** (`UP` in Eureka; `/actuator/health` returns `{"status":"UP"}`; 17 OpenAPI paths exposed) |
| **User Service** | `8083` | `MECANICO-USER-SERVICE` | **PASS** (`UP` in Eureka; `/api/internal/users/{id}` live) |
| **Users Portal (Backoffice)** | `4200` | — | **PASS** (`HTTP 200`; contains `admin-billing` Backoffice view) |

---

## 2. Verification Results by Feature (`PASS`)

### Feature 1 — QR Code Verification (`ZXing`)
- **Status:** **PASS**
- **Proof:** [Facture_FAC-2026-003.pdf](Facture_FAC-2026-003.pdf) (`4552 bytes`)
- Visually inspected page 1: QR code renders cleanly at bottom-right with caption `"Scannez pour vérifier l'authenticité"`.
- Live endpoint checks via API Gateway (`http://localhost:8084`):
  - `GET /billing/invoices/3/verify` → `{"invoiceRef":"FAC-2026-003","status":"PAID","totalTnd":50.00,"paidAt":"2026-12-29T09:44:41.348729","authentic":true}`
  - `GET /billing/invoices/3/verify?ref=FAC-2026-003` → `..."refMatches":true`
  - `GET /billing/invoices/3/verify?ref=FAC-9999-999` → `..."refMatches":false`

### Feature 2 — Credit Note PDF (*Avoir de Remboursement*)
- **Status:** **PASS**
- **Proof:** [Avoir_AV-2026-004.pdf](Avoir_AV-2026-004.pdf) (`4799 bytes`), [Avoir_AV-2026-008.pdf](Avoir_AV-2026-008.pdf) (`4792 bytes`)
- Triggered `POST /billing/invoices/8/refund` on a newly paid `85.00 TND` invoice (`100.00` subtotal, `15%` GOLD discount).
- Visually inspected `Avoir_AV-2026-008.pdf`:
  - Header: **`AVOIR / REMBOURSEMENT`**, ref **`AV-2026-008`**, original ref **`Facture d'origine : FAC-2026-008`**, status **`REFUNDED`**.
  - Banner: *"Avoir de remboursement émis en annulation financière de la facture FAC-2026-008."*
  - Amounts: `-100,00 TND` initial, `+15,00 TND` discount reversal, **`-85,00 TND`** total refunded, `-8,50 TND` commission reversal, `-76,50 TND` provider payout adjustment.
  - QR code embedded bottom-right.
  - `GET /billing/invoices/4/verify?ref=AV-2026-004` returns `"creditNoteRef":"AV-2026-004"`, `"authentic":true`, `"refMatches":true`.

### Feature 3 — Automated Event-Driven Emails with PDF Attachment (`Gmail SMTP`)
- **Status:** **PASS**
- **Proof:** [email_and_feign_logs.txt](email_and_feign_logs.txt) (`9834 bytes`)
- Gmail SMTP (`billing.mail.enabled: true`) sent **all lifecycle emails cleanly with zero `AuthenticationFailedException` and zero async errors**:
  - Invoice confirmed/generated (`FAC-2026-001` through `FAC-2026-008`)
  - Invoice cancelled/rejected (`FAC-2026-007`) → sent to `admin@mecanico.tn`
  - Invoice paid (`FAC-2026-001`, `003`, `004`, `005`, `006`, `008`) with PDF attachment
  - Invoice refunded (`AV-2026-004`, `AV-2026-008`) with Avoir PDF attachment

### Feature 4 — Loyalty Points & Automatic Tier Upgrade (`Subscription`)
- **Status:** **PASS**
- Tested end-to-end on `driverId = 99`:
  1. Initial `GET /billing/subscriptions/user/99` → `plan=FREE`, `loyaltyPoints=0`, `discount=0%`.
  2. Created & paid `FAC-2026-005` (`120.00 TND`) → **`plan=SILVER`, `loyaltyPoints=120`, `discount=5%`**.
  3. Created `FAC-2026-006` (`subtotal=220.00`, `redeemPoints=20`) → `SILVER 5% (-11.00)` + `20 pts (-1.00)` = **`discount=12.00`**, **`total=208.00 TND`**, points deducted to `100`.
  4. Paid `FAC-2026-006` (`208.00 TND`) → `100 + 208 =` **`308 pts`** → auto-upgraded to **`plan=GOLD`, `discount=15%`**.

### Feature 5 — CSV Financial Report Export
- **Status:** **PASS**
- **Proof:** [rapport_revenus_101.csv](rapport_revenus_101.csv) (`483 bytes`)
- `GET /billing/revenue/101/export` returned `Content-Type: text/csv;charset=UTF-8` with exact columns and calculations:
  ```csv
  Reference,Date,Service,Subtotal_TND,Discount_TND,Total_TND,Commission_10pct_TND,Provider_Payout_TND,Status
  AV-2026-008,2026-12-29 09:45,ASSISTANCE,100.00,15.00,85.00,8.50,76.50,REFUNDED
  FAC-2026-006,2026-12-29 09:45,ASSISTANCE,220.00,12.00,208.00,20.80,187.20,PAID
  FAC-2026-005,2026-12-29 09:45,ASSISTANCE,120.00,0.00,120.00,12.00,108.00,PAID
  FAC-2026-003,2026-12-29 09:44,FUEL,50.00,0.00,50.00,5.00,45.00,PAID
  FAC-2026-001,2026-12-29 09:44,TOW,145.00,21.75,123.25,12.33,110.92,PAID
  ```

### Feature 6 — OpenFeign + Resilience4j Circuit Breaker
- **Status:** **PASS**
- **Proof:** [email_and_feign_logs.txt](email_and_feign_logs.txt)
- Real lookups succeeded against `mecanico-user-service`:
  - `driverId=1` → `admin@mecanico.tn`
  - `driverId=2` → `driver@mecanico.tn`
- Fallback triggered gracefully for `driverId=99` (`404 Not Found` from `mecanico-user-service`):
  - Logged CircuitBreaker warning and used `billing.mail.fallback-recipient` (`rayenkahloun15@gmail.com`).
  - Emails delivered cleanly to `rayenkahloun15@gmail.com`.

### Swagger / OpenAPI
- **Status:** **PASS**
- **Proof:** [openapi_billing_v3.json](openapi_billing_v3.json) (`15452 bytes`, 17 endpoints)
- `http://localhost:8087/swagger-ui.html` → `HTTP 200`
- `http://localhost:8084/billing-service/v3/api-docs` → `HTTP 200`

---

## 3. Bugs Fixed During Audit (`FIXED`)

1. **`UserServiceClient.java` Feign service ID mismatch:**
   - Changed `@FeignClient(name = "user-service")` → `@FeignClient(name = "mecanico-user-service")` to match `user-service`'s actual Eureka registration name.
2. **`billing-service/src/main/resources/application.yml` `/actuator/health` timeout:**
   - Added `management.health.mail.enabled: false` so Spring Boot's `MailHealthIndicator` does not hang `/actuator/health` on `smtp.gmail.com:587`. Verified `/actuator/health` now responds instantly with `{"status":"UP"}`.
3. **`billing.verify-base-url` default port mismatch:**
   - Updated default from `http://localhost:8080/billing/invoices` → `http://localhost:8084/billing/invoices` so QR codes point to the active API Gateway port (`8084`).
   - All existing Gmail SMTP keys and `billing.mail.enabled: true` were preserved untouched.
4. **`Frontend/users-portal/src/app/pages/admin-billing/admin-billing.ts` PDF filename fix:**
   - Updated `pdf(inv)` to download `REFUNDED` invoices as `AV-2026-XXX.pdf` instead of `FAC-2026-XXX.pdf` (`const prefix = inv.status === 'REFUNDED' ? 'AV' : 'FAC';`).
5. **Compilation verified:** `mvn clean compile -DskipTests` passed (`BUILD SUCCESS`, 38 source files).

---

## 4. Browser UI Screenshots (`PASS`)

All live UI screenshots were captured via Chrome remote debugging and saved in `docs/billing-ms6-audit/captures/`:

| Screenshot | URL Verified | Key Observations |
| --- | --- | --- |
| [01_eureka_dashboard.png](../captures/01_eureka_dashboard.png) | `http://localhost:8761` | `BILLING-SERVICE` (`:8087`), `MECANICO-API-GATEWAY` (`:8084`), and `MECANICO-USER-SERVICE` (`:8083`) all **`UP (1)`**. |
| [02_swagger_billing_ms6.png](../captures/02_swagger_billing_ms6.png) | `http://localhost:8087/swagger-ui.html` | `Billing & Payment API` expanded showing all endpoints including `GET /billing/invoices/{id}/verify` and `GET /billing/revenue/{providerId}/export` (no console errors). |
| [03a_backoffice_login.png](../captures/03a_backoffice_login.png) | `http://localhost:4200/login` | Backoffice login screen with built-in demo account buttons. |
| [03_backoffice_billing_dashboard.png](../captures/03_backoffice_billing_dashboard.png) | `http://localhost:4200/admin/billing` | Signed in as Admin (`Amine Ben Salah`): KPIs (`8` total invoices, `4` paid, `501 TND` gross, `50 TND` commission) and all 8 invoices (`PAID`, `REFUNDED`, `PENDING`, `CANCELLED`) with `Pay` / `Cancel` / `Refund` / PDF buttons. |

---

## 5. Remaining Items (`TODO`)

1. **Swagger Servers dropdown & mojibake (cosmetic, optional):**
   - `OpenApiConfig.java` in `billing-service` lists `8086`/`8080` in the Swagger **Servers** dropdown while the active ports are `8087`/`8084`.
   - Some older French `@Operation` summaries in `BillingController.java` show UTF-8 mojibake (e.g., `SynthÃ¨se financiÃ¨re`); newer endpoints (`/verify`, `/pdf`, `/export`, `/search`) render cleanly.
2. **Backoffice minor notes:**
   - The `admin-billing` table shows PDF download buttons per invoice (now saving `AV-2026-XXX.pdf` for `REFUNDED` invoices); there is no dedicated CSV export button wired in the Angular Backoffice UI yet (backend `GET /billing/revenue/{providerId}/export` is live and verified).
   - 2× `503 Service Unavailable` console warnings appear on `/admin/billing` because optional sibling services (`provider-service`, `request-service`) were not started during this MS6-focused run.
   - Refund endpoint is `POST /billing/invoices/{id}/refund` (not `PUT`), and subscription lookup is `GET /billing/subscriptions/user/{userId}`.
   - `Frontend/marketplace-portal` does not have `node_modules` installed (billing is active in `Frontend/users-portal` on `:4200` as requested).
