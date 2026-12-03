@echo off
setlocal
echo Starting the complete Mecanico application

set "MAVEN_BIN=C:\Program Files\JetBrains\IntelliJ IDEA 2025.2.1\plugins\maven\lib\maven3\bin"
where mvn >nul 2>nul
if errorlevel 1 if exist "%MAVEN_BIN%\mvn.cmd" set "PATH=%MAVEN_BIN%;%PATH%"
where mvn >nul 2>nul
if errorlevel 1 (
    echo Maven was not found. Install Maven or add it to PATH.
    pause
    exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
    echo npm was not found. Install Node.js and add it to PATH.
    pause
    exit /b 1
)

start "Mecanico Eureka Server" /D "%~dp0eureka-server" cmd /k mvn spring-boot:run
timeout /t 5 /nobreak >nul
start "Mecanico API Gateway" /D "%~dp0api-gateway" cmd /k mvn spring-boot:run
start "Mecanico Provider Service" /D "%~dp0backend" cmd /k mvn spring-boot:run
start "Mecanico Frontend" /D "%~dp0frontend" cmd /k call run-frontend.bat

echo.
echo Eureka Dashboard: http://localhost:8761
echo API Gateway:      http://localhost:8081/api/providers
echo Provider Swagger: http://localhost:8084/swagger-ui.html
echo Angular Frontend: http://localhost:4200
