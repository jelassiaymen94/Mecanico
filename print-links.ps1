$Host.UI.RawUI.WindowTitle = "Mecanico - Service Ports & Links"

Write-Host ""
Write-Host "========================================================================" -ForegroundColor Red
Write-Host "  MECANICO PLATFORM - RUNNING SERVICES & CLICKABLE LINKS" -ForegroundColor White
Write-Host "========================================================================" -ForegroundColor Red
Write-Host ""
Write-Host "  FRONTEND PORTALS" -ForegroundColor Yellow
Write-Host "  [4202] Mecanico Hub (Homepage)   ->  http://localhost:4202" -ForegroundColor Cyan
Write-Host "  [4202] Parts Marketplace         ->  http://localhost:4202/marketplace" -ForegroundColor Cyan
Write-Host "  [4202] Live Dispatch & Tracking  ->  http://localhost:4202/dispatch" -ForegroundColor Cyan
Write-Host "  [4202] Mon Garage & Passeport    ->  http://localhost:4202/garage" -ForegroundColor Cyan
Write-Host "  [4202] Demandes d'intervention   ->  http://localhost:4202/requests" -ForegroundColor Cyan
Write-Host "  [4202] Garages & Prestataires    ->  http://localhost:4202/providers" -ForegroundColor Cyan
Write-Host "  [4202] Facturation & Paiements   ->  http://localhost:4202/billing" -ForegroundColor Cyan
Write-Host "  [4202] Avis & Évaluations        ->  http://localhost:4202/reviews" -ForegroundColor Cyan
Write-Host "  [4200] Admin Users & Access      ->  http://localhost:4200" -ForegroundColor Cyan
Write-Host "  [4201] Vehicle Passport Portal   ->  http://localhost:4201" -ForegroundColor Cyan
Write-Host ""
Write-Host "  BACKEND MICROSERVICES & SWAGGER UI" -ForegroundColor Yellow
Write-Host "  [8761] Eureka Discovery Server   ->  http://localhost:8761" -ForegroundColor Green
Write-Host "  [8084] API Gateway Hub           ->  http://localhost:8084" -ForegroundColor Green
Write-Host "  [8083] User Service (Swagger)    ->  http://localhost:8083/swagger-ui.html" -ForegroundColor Green
Write-Host "  [8082] Vehicle Passport (Swag.)  ->  http://localhost:8082/swagger-ui.html" -ForegroundColor Green
Write-Host "  [8085] Marketplace (Swagger)     ->  http://localhost:8085/swagger-ui.html" -ForegroundColor Green
Write-Host "  [8086] Dispatch (Swagger)        ->  http://localhost:8086/swagger-ui.html" -ForegroundColor Green
Write-Host "  [8087] Billing (Swagger)         ->  http://localhost:8087/swagger-ui.html" -ForegroundColor Green
Write-Host "  [8088] Provider (Swagger)        ->  http://localhost:8088/swagger-ui.html" -ForegroundColor Green
Write-Host "  [8089] Request (Swagger)         ->  http://localhost:8089/swagger-ui.html" -ForegroundColor Green
Write-Host "  [8090] Review (Swagger)          ->  http://localhost:8090/swagger-ui.html" -ForegroundColor Green
Write-Host ""
Write-Host "  DATABASES" -ForegroundColor Yellow
Write-Host "  - MySQL (:3306): mecanico_users_db, mecanico_vehicle_passport_db, mecanico_marketplace_db, mecanico_dispatch_db, mecanico_provider_db, mecanico_review_db" -ForegroundColor Gray
Write-Host "  - H2 Embedded  : billing-service (in-memory), request-service (./data/requestdb)" -ForegroundColor Gray
Write-Host "========================================================================" -ForegroundColor Red
Write-Host ""
