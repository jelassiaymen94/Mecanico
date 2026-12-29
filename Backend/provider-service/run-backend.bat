@echo off
setlocal
echo ========================================================
echo   Demarrage de Mecanico Provider Service (MS4)
echo ========================================================

set "JAVA_HOME=C:\Users\%USERNAME%\.jdks\jbr-17.0.14"
set "PATH=%JAVA_HOME%\bin;C:\Program Files\JetBrains\IntelliJ IDEA 2025.2.1\plugins\maven\lib\maven3\bin;%PATH%"

echo Verification de Java:
java -version
if %ERRORLEVEL% NEQ 0 (
    echo Erreur: Java 17 non detecte.
    pause
    exit /b 1
)

echo.
echo Lancement de Spring Boot sur le port 8084...
call "C:\Program Files\JetBrains\IntelliJ IDEA 2025.2.1\plugins\maven\lib\maven3\bin\mvn.cmd" spring-boot:run

pause
