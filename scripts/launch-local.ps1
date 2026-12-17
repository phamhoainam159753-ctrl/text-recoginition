$ErrorActionPreference = 'Stop'

$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

function Test-PortOpen {
  param(
    [string]$HostName = '127.0.0.1',
    [int]$Port = 3000,
    [int]$TimeoutMs = 200
  )
  try {
    $client = New-Object System.Net.Sockets.TcpClient
    $iar = $client.BeginConnect($HostName, $Port, $null, $null)
    $ok = $iar.AsyncWaitHandle.WaitOne($TimeoutMs, $false)
    if ($ok -and $client.Connected) {
      $client.EndConnect($iar)
      $client.Close()
      return $true
    }
    $client.Close()
    return $false
  } catch {
    return $false
  }
}

if (-not (Test-PortOpen)) {
  if (-not (Test-Path (Join-Path $ProjectRoot '.next\BUILD_ID'))) {
    $buildProc = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', 'npm run build' -WorkingDirectory $ProjectRoot -WindowStyle Hidden -Wait -PassThru
    if ($buildProc.ExitCode -ne 0) {
      exit $buildProc.ExitCode
    }
  }

  $nextDir = Join-Path $ProjectRoot '.next'
  if (-not (Test-Path $nextDir)) {
    New-Item -ItemType Directory -Path $nextDir -Force | Out-Null
  }
  $logFile = Join-Path $nextDir 'server.log'
  $errFile = Join-Path $nextDir 'server.err.log'
  $nextBin = Join-Path $ProjectRoot 'node_modules\.bin\next.cmd'

  if (Test-Path $nextBin) {
    Start-Process -FilePath $nextBin -ArgumentList 'start', '-H', '0.0.0.0', '-p', '3000' -WorkingDirectory $ProjectRoot -WindowStyle Hidden -RedirectStandardOutput $logFile -RedirectStandardError $errFile | Out-Null
  } else {
    Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', 'npm run start -- -H 0.0.0.0 -p 3000' -WorkingDirectory $ProjectRoot -WindowStyle Hidden -RedirectStandardOutput $logFile -RedirectStandardError $errFile | Out-Null
  }

  $deadline = (Get-Date).AddSeconds(15)
  while ((Get-Date) -lt $deadline) {
    if (Test-PortOpen) { break }
    Start-Sleep -Milliseconds 250
  }
}

$url = 'http://localhost:3000'
$browserCandidates = @(
  "$env:ProgramFiles(x86)\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "$env:ProgramFiles(x86)\Google\Chrome\Application\chrome.exe",
  "$env:LocalAppData\Google\Chrome\Application\chrome.exe"
)

$browserExe = $browserCandidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if ($browserExe) {
  Start-Process -FilePath $browserExe -ArgumentList "--app=$url"
} else {
  Start-Process $url
}
