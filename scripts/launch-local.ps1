$ErrorActionPreference = 'Stop'

$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

Add-Type -AssemblyName System.Windows.Forms | Out-Null

function Show-Info {
  param([string]$Message, [string]$Title = 'SmartOCR XLA')
  [System.Windows.Forms.MessageBox]::Show($Message, $Title, 'OK', 'Information') | Out-Null
}

function Show-Error {
  param([string]$Message, [string]$Title = 'SmartOCR XLA - Loi')
  [System.Windows.Forms.MessageBox]::Show($Message, $Title, 'OK', 'Error') | Out-Null
}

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

# 1. Check Node.js / npm
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
$npmCmd = Get-Command npm -ErrorAction SilentlyContinue
if (-not $nodeCmd -or -not $npmCmd) {
  $wingetCmd = Get-Command winget -ErrorAction SilentlyContinue
  if ($wingetCmd) {
    $choice = [System.Windows.Forms.MessageBox]::Show(
      "May tinh chua cai Node.js. Ban co muon tu dong cai Node.js LTS ngay bay gio khong?",
      'SmartOCR XLA - Thieu Node.js',
      'YesNo',
      'Question'
    )
    if ($choice -eq 'Yes') {
      $installProc = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', 'title Cai dat Node.js LTS... && winget install OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements' -Wait -PassThru
      if ($installProc.ExitCode -ne 0) {
        Show-Error "Khong the tu dong cai Node.js. Vui long tai tai https://nodejs.org roi mo lai app."
        Start-Process 'https://nodejs.org'
        exit 1
      }
      $env:Path = [System.Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [System.Environment]::GetEnvironmentVariable('Path', 'User')
    } else {
      Start-Process 'https://nodejs.org'
      exit 1
    }
  } else {
    Show-Error "May tinh chua cai Node.js. Trinh duyet se mo trang tai Node.js LTS; hay cai xong roi mo lai SmartOCR XLA."
    Start-Process 'https://nodejs.org'
    exit 1
  }
}

# 2. Ensure .env.local exists
$envLocal = Join-Path $ProjectRoot '.env.local'
$envExample = Join-Path $ProjectRoot '.env.example'
if (-not (Test-Path $envLocal) -and (Test-Path $envExample)) {
  Copy-Item $envExample $envLocal -Force
}

# 3. Auto-setup on first run (npm install + npm run build)
$needsInstall = -not (Test-Path (Join-Path $ProjectRoot 'node_modules\.bin\next.cmd'))
$needsBuild = -not (Test-Path (Join-Path $ProjectRoot '.next\BUILD_ID'))

if ($needsInstall -or $needsBuild) {
  $setupSteps = @()
  if ($needsInstall) { $setupSteps += 'echo [1/2] Dang cai dat thu vien (chi can 1 lan dau)... && call npm install' }
  if ($needsBuild) { $setupSteps += 'echo [2/2] Dang dong goi ung dung... && call npm run build' }
  $setupCmd = 'title SmartOCR XLA - Dang cai dat lan dau && ' + ($setupSteps -join ' && ')

  $setupProc = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', $setupCmd -WorkingDirectory $ProjectRoot -Wait -PassThru
  if ($setupProc.ExitCode -ne 0) {
    Show-Error "Qua trinh cai dat gap loi (ma $($setupProc.ExitCode)). Vui long kiem tra ket noi mang lan dau va thu lai."
    exit $setupProc.ExitCode
  }
}

# 4. Start production server silently if not running
if (-not (Test-PortOpen)) {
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

  $deadline = (Get-Date).AddSeconds(20)
  while ((Get-Date) -lt $deadline) {
    if (Test-PortOpen) { break }
    Start-Sleep -Milliseconds 250
  }
}

# 5. Open app in standalone App Mode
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
