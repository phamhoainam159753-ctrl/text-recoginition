$ErrorActionPreference = 'SilentlyContinue'

$connections = Get-NetTCPConnection -LocalPort 3000 -State Listen
if ($connections) {
  $pids = $connections | Select-Object -ExpandProperty OwningProcess -Unique
  foreach ($procId in $pids) {
    if ($procId -gt 0) {
      Stop-Process -Id $procId -Force
      Write-Host "Stopped SmartOCR local server (PID $procId)."
    }
  }
} else {
  Write-Host "SmartOCR local server is not running on port 3000."
}
