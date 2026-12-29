param(
  [switch]$BackendOnly,
  [switch]$FrontendOnly
)

$root = $PSScriptRoot
& "$root\stop-all.ps1"
& "$root\print-links.ps1"

if (-not $FrontendOnly) {
  $mvnw = "$root\Backend\dispatch-service\mvnw.cmd"
  $jdk = "$env:USERPROFILE\.jdks\jbr-25.0.3"
  $backends = @(
    @{ Name = "Eureka Server (:8761)"; Dir = "$root\Backend\eureka-server"; Cmd = "spring-boot:run" },
    @{ Name = "API Gateway (:8084)"; Dir = "$root\Backend\api-gateway"; Cmd = "spring-boot:run" },
    @{ Name = "User Service (:8083)"; Dir = "$root\Backend\user-service"; Cmd = "spring-boot:run" },
    @{ Name = "Vehicle Passport (:8082)"; Dir = "$root\Backend\vehicle-passport-service"; Cmd = "spring-boot:run" },
    @{ Name = "Marketplace Service (:8085)"; Dir = "$root\Backend\marketplace-service"; Cmd = "spring-boot:run" },
    @{ Name = "Dispatch Service (:8086)"; Dir = "$root\Backend\dispatch-service"; Cmd = "spring-boot:run" },
    @{ Name = "Billing Service (:8087)"; Dir = "$root\Backend\billing-service"; Cmd = "spring-boot:run" },
    @{ Name = "Provider Service (:8088)"; Dir = "$root\Backend\provider-service"; Cmd = "spring-boot:run" },
    @{ Name = "Request Service (:8089)"; Dir = "$root\Backend\request-service"; Cmd = "spring-boot:run" },
    @{ Name = "Review Service (:8090)"; Dir = "$root\Backend\review-service"; Cmd = "spring-boot:run" }
  )

  foreach ($svc in $backends) {
    Write-Host "Starting $($svc.Name)..." -ForegroundColor Green
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$Host.UI.RawUI.WindowTitle = '$($svc.Name)'; if (Test-Path '$jdk') { `$env:JAVA_HOME = '$jdk' }; cd '$($svc.Dir)'; & '$mvnw' -f '$($svc.Dir)\pom.xml' $($svc.Cmd)"
  }
}

if (-not $BackendOnly) {
  $frontends = @(
    @{ Name = "Frontend Users (:4200)"; Dir = "$root\Frontend\users-portal"; Cmd = "npm start -- --port 4200" },
    @{ Name = "Frontend Vehicle Passport (:4201)"; Dir = "$root\Frontend\vehicle-passport-portal"; Cmd = "npm start -- --port 4201" },
    @{ Name = "Frontend Marketplace (:4202)"; Dir = "$root\Frontend\marketplace-portal"; Cmd = "npm start" }
  )

  foreach ($fe in $frontends) {
    Write-Host "Starting $($fe.Name)..." -ForegroundColor Cyan
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$Host.UI.RawUI.WindowTitle = '$($fe.Name)'; cd '$($fe.Dir)'; $($fe.Cmd)"
  }
}

Write-Host ""
Write-Host "All services launched. Click any URL above to open in your browser." -ForegroundColor White
