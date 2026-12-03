Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "  MECANICO PLATFORM - SEMAINE 5 RUNNER (PowerShell)" -ForegroundColor Cyan
Write-Host "  ESPRIT MT-41 Distributed Architecture Standard" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan

$root = $PSScriptRoot

Write-Host "`n[1/4] Starting Eureka Discovery Server (Port 8761)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\eureka-server'; mvn spring-boot:run"
Start-Sleep -Seconds 12

Write-Host "[2/4] Starting MS6 Billing and Payment Service (Port 8086)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\billing-service'; mvn spring-boot:run"
Start-Sleep -Seconds 10

Write-Host "[3/4] Starting Spring Cloud API Gateway (Port 8080)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\api-gateway'; mvn spring-boot:run"
Start-Sleep -Seconds 8

Write-Host "[4/4] Starting Angular 18+ Frontend (Port 4200)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\mecanico-frontend'; npm start"

Write-Host "`nAll 4 services successfully launched in dedicated windows!" -ForegroundColor Green
Write-Host "  Eureka Registry:     http://localhost:8761" -ForegroundColor White
Write-Host "  Swagger UI Docs:     http://localhost:8086/swagger-ui.html" -ForegroundColor White
Write-Host "  H2 In-Memory DB:     http://localhost:8086/h2-console" -ForegroundColor White
Write-Host "  Spring Cloud Gateway:http://localhost:8080/billing" -ForegroundColor White
Write-Host "  Angular Frontend:    http://localhost:4200" -ForegroundColor White
