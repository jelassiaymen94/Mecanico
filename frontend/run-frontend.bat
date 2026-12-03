@echo off
setlocal
echo ========================================================
echo   Demarrage de Mecanico Frontend Angular (MS4)
echo ========================================================

cd /d "%~dp0"

if not exist "node_modules" (
    echo Installation des dependances npm...
    call npm install
)

echo.
echo Lancement du serveur Angular sur http://localhost:4200...
call npx ng serve --open

pause
