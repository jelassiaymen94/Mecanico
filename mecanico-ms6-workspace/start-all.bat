@echo off
title MECANICO MS6 - Orchestrator (Semaine 5)
echo ========================================================
echo   MECANICO PLATFORM - SEMAINE 5 RUNNER
echo   ESPRIT MT-41 Distributed Architecture Standard
echo ========================================================

echo [1/4] Starting Eureka Discovery Server (Port 8761)...
start "MECANICO :: Eureka Server (8761)" cmd /k "cd eureka-server && mvn spring-boot:run"
timeout /t 12 /nobreak

echo [2/4] Starting MS6 Billing and Payment Service (Port 8086)...
start "MECANICO :: MS6 Billing Service (8086)" cmd /k "cd billing-service && mvn spring-boot:run"
timeout /t 10 /nobreak

echo [3/4] Starting Spring Cloud API Gateway (Port 8080)...
start "MECANICO :: API Gateway (8080)" cmd /k "cd api-gateway && mvn spring-boot:run"
timeout /t 8 /nobreak

echo [4/4] Starting Angular 18+ Frontend (Port 4200)...
start "MECANICO :: Angular Frontend (4200)" cmd /k "cd mecanico-frontend && npm start"

echo.
echo ========================================================
echo   ALL 4 SERVICES ARE LAUNCHING IN SEPARATE WINDOWS!
echo   Eureka:        http://localhost:8761
echo   Swagger UI:    http://localhost:8086/swagger-ui.html
echo   H2 Console:    http://localhost:8086/h2-console
echo   API Gateway:   http://localhost:8080/billing/...
echo   Angular Web:   http://localhost:4200
echo ========================================================
pause
