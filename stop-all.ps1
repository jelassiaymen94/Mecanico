$ports = @(8761, 8084, 8083, 8082, 8085, 8086, 8087, 8088, 8089, 4200, 4201, 4202)
$killed = 0

foreach ($p in $ports) {
  $matches = netstat -ano | Select-String ":$p\s+.*LISTENING\s+(\d+)"
  foreach ($m in $matches) {
    $procId = [int]$m.Matches.Groups[1].Value
    if ($procId -gt 0) {
      $proc = Get-Process -Id $procId -ErrorAction SilentlyContinue
      if ($proc) {
        Write-Host "Stopping $($proc.ProcessName) (PID $procId) on port $p..." -ForegroundColor Yellow
        Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
        $killed++
      }
    }
  }
}

if ($killed -eq 0) {
  Write-Host "All Mecanico ports (8761, 8082-8086, 4200-4202) are already free." -ForegroundColor Green
} else {
  Write-Host "Freed $killed process(es). All Mecanico ports are now clear." -ForegroundColor Green
}
