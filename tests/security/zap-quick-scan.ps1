#Requires -Version 5.1
<#
.SYNOPSIS
  Ejecuta un escaneo DAST con OWASP ZAP y resume los hallazgos.

.DESCRIPTION
  Usa el modo "quick scan" de ZAP (spider + escaneo activo) contra una URL
  local, guarda el reporte JSON y falla si encuentra alertas de riesgo alto.

.PARAMETER Target
  URL a escanear. Por defecto el frontend local.

.PARAMETER Name
  Nombre corto para los archivos de resultados (frontend, api, ...).

.PARAMETER ZapHome
  Directorio que contiene zap.bat. Si se omite, se busca en ZAP_HOME y en las
  rutas habituales de instalación.

.EXAMPLE
  .\zap-quick-scan.ps1 -Target http://localhost:5173 -Name frontend
#>
[CmdletBinding()]
param(
  [string]$Target = 'http://localhost:5173',
  [string]$Name = 'frontend',
  [string]$ZapHome = $env:ZAP_HOME
)

$ErrorActionPreference = 'Stop'
$repoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$resultsDir = Join-Path $PSScriptRoot 'results'
New-Item -ItemType Directory -Force -Path $resultsDir | Out-Null

function Find-ZapHome {
  param([string]$Preferred)
  $candidates = @(
    $Preferred,
    $env:ZAP_HOME,
    (Join-Path $env:LOCALAPPDATA 'Temp\opencode\zap\ZAP_2.17.0'),
    'C:\Program Files\ZAP\Zed Attack Proxy',
    'C:\Program Files\Zed Attack Proxy',
    'C:\Program Files\OWASP\Zed Attack Proxy'
  ) | Where-Object { $_ -and (Test-Path (Join-Path $_ 'zap.bat')) }
  if (-not $candidates) {
    throw 'No se encontró zap.bat. Instala ZAP o define ZAP_HOME. Descarga: https://www.zaproxy.org/download/'
  }
  return (Resolve-Path @($candidates)[0]).Path
}

function Find-JavaHome {
  param([string]$Preferred)
  $candidates = @(
    $Preferred,
    $env:JAVA_HOME,
    (Get-ChildItem 'C:\Program Files\Microsoft\jdk-*' -Directory -ErrorAction SilentlyContinue |
      Sort-Object Name -Descending | Select-Object -First 1 -ExpandProperty FullName),
    (Get-ChildItem 'C:\Program Files\Eclipse Adoptium\jdk-*' -Directory -ErrorAction SilentlyContinue |
      Sort-Object Name -Descending | Select-Object -First 1 -ExpandProperty FullName)
  ) | Where-Object { $_ -and (Test-Path (Join-Path $_ 'bin\java.exe')) }
  if (-not $candidates) {
    throw 'No se encontró Java 17+. Instala Microsoft OpenJDK 21 o define JAVA_HOME.'
  }
  return (Resolve-Path @($candidates)[0]).Path
}

$zapDir = Find-ZapHome -Preferred $ZapHome
$javaHome = Find-JavaHome
$env:JAVA_HOME = $javaHome
$env:Path = "$(Join-Path $javaHome 'bin');$env:Path"

$reportFile = Join-Path $resultsDir "zap-$Name.json"
$summaryFile = Join-Path $resultsDir "zap-$Name-summary.json"
$logFile = Join-Path $resultsDir "zap-$Name.log"

Write-Host "ZAP:    $zapDir"
Write-Host "Java:   $javaHome"
Write-Host "Target: $Target"
Write-Host "Report: $reportFile"

Push-Location $zapDir
try {
  & .\zap.bat -cmd -quickurl $Target -quickout $reportFile -quickprogress 2>&1 |
    Tee-Object -FilePath $logFile |
    Out-Host
  $zapExit = $LASTEXITCODE
} finally {
  Pop-Location
}

if ($zapExit -ne 0 -or -not (Test-Path $reportFile)) {
  throw "ZAP terminó con código $zapExit y no generó el reporte esperado."
}

$riskNames = @{
  '3' = 'High'
  '2' = 'Medium'
  '1' = 'Low'
  '0' = 'Informational'
}
$riskOrder = @('High', 'Medium', 'Low', 'Informational')

$data = Get-Content -Raw -LiteralPath $reportFile | ConvertFrom-Json
$alerts = @($data.site.alerts)
$findings = $alerts | ForEach-Object {
  [pscustomobject]@{
    Alert       = $_.alert
    Risk        = $riskNames[[string]$_.riskcode]
    Confidence  = $_.confidence
    Instances   = [int]$_.count
    PluginId    = $_.pluginid
    Solution    = ($_.solution -replace '<[^>]+>', '' -replace '\s+', ' ').Trim()
  }
} | Sort-Object @{ Expression = { $riskOrder.IndexOf($_.Risk) } }, Alert

$totals = [ordered]@{}
foreach ($risk in $riskOrder) {
  $totals[$risk] = @($findings | Where-Object { $_.Risk -eq $risk }).Count
}

$summary = [pscustomobject]@{
  target      = $Target
  generatedAt = (Get-Date).ToString('o')
  report      = $reportFile
  totals      = [pscustomobject]$totals
  findings    = @($findings)
}
$summary | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $summaryFile -Encoding UTF8

Write-Host ''
Write-Host 'Resumen ZAP'
Write-Host '-----------'
$findings | Select-Object Risk, Alert, Confidence, Instances | Format-Table -AutoSize | Out-Host
Write-Host ("High: {0} | Medium: {1} | Low: {2} | Informational: {3}" -f `
  $totals['High'], $totals['Medium'], $totals['Low'], $totals['Informational'])
Write-Host "Resumen JSON: $summaryFile"

if ($totals['High'] -gt 0) {
  Write-Error "ZAP encontró $($totals['High']) hallazgo(s) de riesgo alto."
  exit 1
}

exit 0
