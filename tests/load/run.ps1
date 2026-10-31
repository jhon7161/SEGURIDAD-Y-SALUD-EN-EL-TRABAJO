#Requires -Version 5.1
<#
.SYNOPSIS
  Ejecuta las pruebas de carga y estrés de OPTIMUS con k6.

.DESCRIPTION
  Perfiles disponibles:
    smoke  - 10 iteraciones, 1 usuario virtual.
    load   - carga sostenida (5 VUs por 40 s por defecto).
    stress - rampa hasta 20 VUs para encontrar el punto de degradación.

  El API de prueba debe tener elevado RATE_LIMIT_MAX (por ejemplo 100000)
  para medir la aplicación y no el limitador de peticiones. En local puede
  levantarse en el puerto 3002:
    $env:PORT=3002; $env:RATE_LIMIT_MAX=100000; npx tsx src/server.ts

.PARAMETER Profile
  smoke, load o stress.

.PARAMETER ApiUrl
  URL del API bajo prueba. Por defecto http://localhost:3002.

.PARAMETER Vus
  Usuarios virtuales para el perfil load.

.PARAMETER Duration
  Duración del perfil load (por ejemplo 40s o 2m).

.EXAMPLE
  .\run.ps1 -Profile load
#>
[CmdletBinding()]
param(
  [ValidateSet('smoke', 'load', 'stress')]
  [string]$Profile = 'smoke',
  [string]$ApiUrl = 'http://localhost:3002',
  [int]$Vus = 5,
  [string]$Duration = '40s',
  [string]$K6Bin = $env:K6_BIN
)

$ErrorActionPreference = 'Stop'
$repoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$resultsDir = Join-Path $PSScriptRoot 'results'
New-Item -ItemType Directory -Force -Path $resultsDir | Out-Null

function Find-K6 {
  param([string]$Preferred)
  $candidates = @(
    $Preferred,
    $env:K6_BIN,
    'C:\Program Files\k6\k6.exe',
    (Get-Command k6 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source)
  ) | Where-Object { $_ -and (Test-Path $_) }
  if (-not $candidates) {
    throw 'No se encontró k6. Instálalo con: winget install GrafanaLabs.k6'
  }
  return @($candidates)[0]
}

$k6 = Find-K6 -Preferred $K6Bin
if (-not $env:SUPABASE_ANON_KEY) {
  $envFile = Join-Path $repoRoot 'frontend\.env.local'
  if (-not (Test-Path $envFile)) {
    throw 'Falta SUPABASE_ANON_KEY y no existe frontend/.env.local.'
  }
  $envText = Get-Content -Raw -LiteralPath $envFile
  $env:SUPABASE_ANON_KEY = [regex]::Match(
    $envText,
    'VITE_SUPABASE_ANON_KEY=(.+)'
  ).Groups[1].Value.Trim()
}

try {
  $health = Invoke-RestMethod -Uri "$ApiUrl/health" -TimeoutSec 10
  if ($health.status -ne 'ok') { throw "health.status=$($health.status)" }
} catch {
  throw "El API de prueba no responde en $ApiUrl. Levántalo con RATE_LIMIT_MAX alto. Detalle: $_"
}

Write-Host "k6:      $k6"
Write-Host "Perfil:  $Profile"
Write-Host "API:     $ApiUrl"
Write-Host "VUs:     $Vus"
Write-Host "Duración:$Duration"

$arguments = @(
  'run',
  '--env', "PROFILE=$Profile",
  '--env', "API_URL=$ApiUrl",
  '--env', "VUS=$Vus",
  '--env', "DURATION=$Duration",
  '--env', "RESULTS_DIR=$resultsDir",
  (Join-Path $PSScriptRoot 'k6-optimus.js')
)

$previous = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
try {
  & $k6 @arguments
  $exitCode = $LASTEXITCODE
} finally {
  $ErrorActionPreference = $previous
}

$summary = Join-Path $resultsDir "summary-$Profile.json"
if (Test-Path $summary) {
  Write-Host "Resumen: $summary"
}
exit $exitCode
