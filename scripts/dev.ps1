# Lance API FastAPI + front Vite (Kanou phase de test).
# Usage :  .\scripts\dev.ps1   ou   npm run dev:all
# Arrêt : Ctrl+C (coupe les deux).

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root 'backend'
$venvPython = Join-Path $backend '.venv\Scripts\python.exe'
$uvicorn = Join-Path $backend '.venv\Scripts\uvicorn.exe'
$apiHost = '127.0.0.1'
$apiPort = 8000
$frontPort = 5173

function Ensure-Backend {
  if (-not (Test-Path $uvicorn)) {
    Write-Host 'Création du venv backend…'
    Push-Location $backend
    try {
      python -m venv .venv
      & $venvPython -m pip install -r requirements.txt
      if (-not (Test-Path (Join-Path $backend '.env'))) {
        Copy-Item .env.example .env
      }
    } finally {
      Pop-Location
    }
  }
}

function Ensure-FrontEnv {
  $envFile = Join-Path $root '.env'
  if (-not (Test-Path $envFile)) {
    @"
VITE_API_URL=http://${apiHost}:${apiPort}
VITE_APPS_SCRIPT_URL=
VITE_APK_URL=#
"@ | Set-Content -Path $envFile -Encoding utf8
    return
  }

  $content = Get-Content $envFile -Raw
  if ($content -notmatch '(?m)^VITE_API_URL=') {
    Add-Content $envFile "`nVITE_API_URL=http://${apiHost}:${apiPort}"
  } elseif ($content -match '(?m)^VITE_API_URL=\s*$') {
    $updated = $content -replace '(?m)^VITE_API_URL=\s*$', "VITE_API_URL=http://${apiHost}:${apiPort}"
    Set-Content -Path $envFile -Value $updated -Encoding utf8 -NoNewline
  }
}

Ensure-Backend
Ensure-FrontEnv

$apiProc = $null
$frontProc = $null

function Stop-Dev {
  foreach ($p in @($frontProc, $apiProc)) {
    if ($null -eq $p) { continue }
    try {
      if (-not $p.HasExited) {
        Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
        Get-CimInstance Win32_Process -Filter "ParentProcessId=$($p.Id)" -ErrorAction SilentlyContinue |
          ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
      }
    } catch { }
  }
}

try {
  Write-Host "API   → http://${apiHost}:${apiPort}"
  Write-Host "Front → http://${apiHost}:${frontPort}"
  Write-Host 'Ctrl+C pour tout arrêter.'
  Write-Host ''

  $apiProc = Start-Process -FilePath $uvicorn `
    -ArgumentList @('app.main:app', '--reload', '--host', $apiHost, '--port', "$apiPort") `
    -WorkingDirectory $backend `
    -PassThru `
    -NoNewWindow

  Start-Sleep -Seconds 1

  $npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
  if (-not $npm) { $npm = Get-Command npm -ErrorAction Stop }
  $npmCmd = $npm.Source

  $frontProc = Start-Process -FilePath $npmCmd `
    -ArgumentList @('run', 'dev', '--', '--host', $apiHost, '--port', "$frontPort") `
    -WorkingDirectory $root `
    -PassThru `
    -NoNewWindow

  Wait-Process -Id $frontProc.Id
} finally {
  Stop-Dev
}
