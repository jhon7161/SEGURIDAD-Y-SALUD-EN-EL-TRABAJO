#Requires -Version 5.1
<#
.SYNOPSIS
  Monitoreo sintético de OPTIMUS: frontend, API, autenticación y módulo SST.

.DESCRIPTION
  Ejecuta comprobaciones de extremo a extremo contra un entorno desplegado y
  devuelve código de salida 1 si alguna falla. Pensado para ejecutarse cada
  minuto desde un programador de tareas o un monitor externo.

.PARAMETER FrontendUrl
  URL pública del frontend. Por defecto http://localhost:5173.

.PARAMETER ApiUrl
  URL pública de la API. Por defecto http://localhost:3000.

.PARAMETER Email
  Cuenta de servicio usada para la comprobación autenticada.

.PARAMETER Password
  Contraseña de la cuenta de servicio.

.PARAMETER SupabaseUrl
  URL del proyecto Supabase. Si se omite se lee de frontend/.env.local.

.PARAMETER SupabaseAnonKey
  Clave anónima de Supabase. Si se omite se lee de frontend/.env.local.

.EXAMPLE
  .\synthetic-check.ps1
#>
[CmdletBinding()]
param(
  [string]$FrontendUrl = 'http://localhost:5173',
  [string]$ApiUrl = 'http://localhost:3000',
  [string]$Email = 'admin@demo-integral.com',
  [string]$Password = 'DemoVamostio2026!',
  [string]$SupabaseUrl = $env:SUPABASE_URL,
  [string]$SupabaseAnonKey = $env:SUPABASE_ANON_KEY,
  [int]$TimeoutSec = 20
)

$ErrorActionPreference = 'Stop'
$repoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$resultsDir = Join-Path $PSScriptRoot 'results'
New-Item -ItemType Directory -Force -Path $resultsDir | Out-Null

if (-not $SupabaseUrl -or -not $SupabaseAnonKey) {
  $envFile = Join-Path $repoRoot 'frontend\.env.local'
  if (Test-Path $envFile) {
    $envText = Get-Content -Raw -LiteralPath $envFile
    if (-not $SupabaseUrl) {
      $SupabaseUrl = [regex]::Match($envText, 'VITE_SUPABASE_URL=(.+)').Groups[1].Value.Trim()
    }
    if (-not $SupabaseAnonKey) {
      $SupabaseAnonKey = [regex]::Match($envText, 'VITE_SUPABASE_ANON_KEY=(.+)').Groups[1].Value.Trim()
    }
  }
}
if (-not $SupabaseUrl -or -not $SupabaseAnonKey) {
  throw 'Faltan SupabaseUrl y SupabaseAnonKey (parámetros o frontend/.env.local).'
}

$checks = New-Object System.Collections.Generic.List[object]

function Add-Result {
  param(
    [string]$Name,
    [bool]$Ok,
    [long]$Milliseconds,
    [string]$Detail
  )
  $checks.Add([pscustomobject]@{
    check        = $Name
    status       = if ($Ok) { 'PASS' } else { 'FAIL' }
    milliseconds = $Milliseconds
    detail       = $Detail
  })
}

function Invoke-Check {
  param([string]$Name, [scriptblock]$Action)
  $watch = [System.Diagnostics.Stopwatch]::StartNew()
  try {
    $detail = & $Action
    $watch.Stop()
    Add-Result -Name $Name -Ok $true -Milliseconds $watch.ElapsedMilliseconds -Detail $detail
  } catch {
    $watch.Stop()
    Add-Result -Name $Name -Ok $false -Milliseconds $watch.ElapsedMilliseconds -Detail $_.Exception.Message
  }
}

Invoke-Check 'frontend' {
  $response = Invoke-WebRequest -Uri $FrontendUrl -UseBasicParsing -TimeoutSec $TimeoutSec
  if ($response.StatusCode -ne 200) { throw "HTTP $($response.StatusCode)" }
  if ($response.Content -notmatch 'OPTIMUS|<div id="root"') {
    throw 'La respuesta no parece la aplicación OPTIMUS.'
  }
  'HTTP 200'
}

Invoke-Check 'api_health' {
  $health = Invoke-RestMethod -Uri "$ApiUrl/health" -TimeoutSec $TimeoutSec
  if ($health.status -ne 'ok') { throw "status=$($health.status)" }
  "status=$($health.status) servicio=$($health.service)"
}

$token = $null
Invoke-Check 'supabase_login' {
  $body = @{ email = $Email; password = $Password } | ConvertTo-Json
  $login = Invoke-RestMethod -Method Post `
    -Uri "$SupabaseUrl/auth/v1/token?grant_type=password" `
    -Headers @{ apikey = $SupabaseAnonKey } `
    -ContentType 'application/json' `
    -Body $body `
    -TimeoutSec $TimeoutSec
  if (-not $login.access_token) { throw 'Sin access_token.' }
  $script:token = $login.access_token
  'access_token recibido'
}

if ($token) {
  $headers = @{ Authorization = "Bearer $token" }

  Invoke-Check 'auth_context' {
    $context = Invoke-RestMethod -Uri "$ApiUrl/v1/auth/context" -Headers $headers -TimeoutSec $TimeoutSec
    if (-not $context.tenant_id) { throw 'Contexto sin tenant_id.' }
    "tenant=$($context.tenant_id) permisos=$(@($context.permissions).Count)"
  }

  Invoke-Check 'sst_emergency' {
    $overview = Invoke-RestMethod -Uri "$ApiUrl/v1/tenant/sst/emergency" -Headers $headers -TimeoutSec $TimeoutSec
    if ($null -eq $overview.summary) { throw 'Respuesta sin summary.' }
    "planes=$($overview.summary.plans) brigadas=$($overview.summary.brigades)"
  }

  Invoke-Check 'tenant_settings' {
    $settings = Invoke-RestMethod -Uri "$ApiUrl/v1/tenant/settings" -Headers $headers -TimeoutSec $TimeoutSec
    if (-not $settings.company) { throw 'Respuesta sin company.' }
    "empresa=$($settings.company.slug)"
  }
}

$failed = @($checks | Where-Object { $_.status -eq 'FAIL' })
$checks | Select-Object check, status, milliseconds, detail | Format-Table -AutoSize | Out-Host
$checkArray = $checks.ToArray()

$summary = [pscustomobject]@{
  checkedAt  = (Get-Date).ToString('o')
  frontend   = $FrontendUrl
  api        = $ApiUrl
  total      = $checkArray.Count
  passed     = $checkArray.Count - $failed.Count
  failed     = $failed.Count
  success    = ($failed.Count -eq 0)
  checks     = $checkArray
}
$reportFile = Join-Path $resultsDir ("synthetic-{0}.json" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
$summary | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $reportFile -Encoding UTF8
Write-Host "Reporte: $reportFile"

if ($failed.Count -gt 0) {
  Write-Error "$($failed.Count) comprobación(es) sintética(s) fallaron."
  exit 1
}
exit 0
