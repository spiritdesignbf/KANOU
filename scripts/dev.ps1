# Lance API FastAPI + front Vite (Kanou phase de test).
# Usage :  .\scripts\dev.ps1   ou   npm run dev:all
# Arrêt : Ctrl+C (coupe les deux).

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root 'backend'
$venvPython = Join-Path $backend '.venv\Scripts\python.exe'
$apiHost = '127.0.0.1'
$apiPort = 8000
$frontPort = 5173

function Ensure-Backend {
  if (-not (Test-Path $venvPython)) {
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
  if (-not (Test-Path $venvPython)) {
    throw "Python venv introuvable : $venvPython"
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

function Free-Port([int]$Port) {
  $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
  foreach ($c in $conns) {
    $procId = $c.OwningProcess
    if ($procId -and $procId -gt 0) {
      Write-Host "Port $Port occupé (PID $procId). Libération…"
      Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
    }
  }
}

Ensure-Backend
Ensure-FrontEnv
Free-Port $apiPort
Free-Port $frontPort
Start-Sleep -Milliseconds 500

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

  # Via python -m uvicorn : certains PC bloquent les .exe du venv (WDAC / Smart App Control).
  $apiProc = Start-Process -FilePath $venvPython `
    -ArgumentList @('-m', 'uvicorn', 'app.main:app', '--reload', '--host', $apiHost, '--port', "$apiPort") `
    -WorkingDirectory $backend `
    -PassThru `
    -NoNewWindow

  if ($apiProc.HasExited) {
    throw "L'API n'a pas démarré (port $apiPort). Voir les logs ci-dessus."
  }

  $healthy = $false
  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Milliseconds 400
    if ($apiProc.HasExited) {
      throw "L'API s'est arrêtée pendant le démarrage (port $apiPort)."
    }
    try {
      $res = Invoke-WebRequest -Uri "http://${apiHost}:${apiPort}/health" -UseBasicParsing -TimeoutSec 1
      if ($res.StatusCode -eq 200) {
        $healthy = $true
        break
      }
    } catch { }
  }
  if (-not $healthy) {
    throw "L'API ne répond pas sur http://${apiHost}:${apiPort}/health"
  }

  $npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
  if (-not $npm) { $npm = Get-Command npm -ErrorAction Stop }
  $npmCmd = $npm.Source

  $frontProc = Start-Process -FilePath $npmCmd `
    -ArgumentList @('run', 'dev', '--', '--host', $apiHost, '--port', "$frontPort", '--strictPort') `
    -WorkingDirectory $root `
    -PassThru `
    -NoNewWindow

  Wait-Process -Id $frontProc.Id
} finally {
  Stop-Dev
}
