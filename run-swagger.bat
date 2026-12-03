@echo off
setlocal
title Mecanico Provider Service - Swagger

echo Starting the Provider Service with its temporary local database...
echo.
echo When the message "Started ProviderServiceApplication" appears, open:
echo http://localhost:8084/swagger-ui.html
echo.

cd /d "%~dp0backend"
call mvn spring-boot:run -Dspring-boot.run.profiles=swagger

pause
