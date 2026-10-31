#Requires -Version 5.1
<#
.SYNOPSIS
  Verifica el ciclo de backup y restauración lógica de tablas críticas.

.DESCRIPTION
  1. Crea un esquema temporal `backup_verify` con una copia de las tablas
     críticas (empresa, sedes, colaboradores, turnos y emergencias).
  2. Exporta esas tablas a un archivo SQL con `supabase db dump`.
  3. Elimina el esquema y lo recrea vacío.
  4. Restaura el archivo SQL con `supabase db query`.
  5. Compara filas y checksum entre el origen y la copia restaurada.

  El esquema temporal se elimina siempre al final. No toca datos de negocio.

.PARAMETER KeepDump
  Conserva el archivo .sql del backup en tests/backup/results.

.EXAMPLE
  .\verify-backup.ps1
#>
[CmdletBinding()]
param(
  [switch]$KeepDump = $true
)

$ErrorActionPreference = 'Stop'
$repoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$resultsDir = Join-Path $PSScriptRoot 'results'
New-Item -ItemType Directory -Force -Path $resultsDir | Out-Null

# En Windows PowerShell 5.1 el shim npx.ps1 falla al resolver el paquete;
# se usa npx.cmd directamente.
$npxCmd = Join-Path (Split-Path (Get-Command node).Source) 'npx.cmd'

$tables = @(
  'core.tenants',
  'core.sites',
  'hr.employees',
  'nm.shift_settings',
  'nm.shift_templates',
  'nm.shift_assignments',
  'nm.shift_groups',
  'nm.shift_group_members',
  'sst.emergency_plans',
  'sst.emergency_brigades',
  'sst.emergency_brigade_members',
  'sst.emergency_drills',
  'sst.emergency_evidence'
)

$schema = 'backup_verify'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$dumpFile = Join-Path $resultsDir "backup-$stamp.sql"
$setupFile = Join-Path $resultsDir "backup-$stamp-setup.sql"
$restoreSetupFile = Join-Path $resultsDir "backup-$stamp-restore-setup.sql"
$reportFile = Join-Path $resultsDir "backup-$stamp-report.json"

function Write-Utf8NoBom {
  param([string]$Path, [string]$Content)
  [System.IO.File]::WriteAllText($Path, $Content, [System.Text.UTF8Encoding]::new($false))
}

function Invoke-SqlFile {
  param([string]$Path)
  $errLog = Join-Path $env:TEMP "supabase-query-$PID.log"
  $previous = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    $output = & $npxCmd --yes supabase@latest db query --linked --file $Path 2>$errLog
    $exitCode = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $previous
  }
  $errorText = if (Test-Path $errLog) { Get-Content -Raw $errLog } else { '' }
  Remove-Item -LiteralPath $errLog -ErrorAction SilentlyContinue
  if ($exitCode -ne 0) {
    throw "Falló la ejecución SQL ($Path):`n$($output -join "`n")`n$errorText"
  }
  return $output
}

function Invoke-Sql {
  param([string]$Sql)
  $sqlFile = Join-Path $env:TEMP "supabase-query-$PID.sql"
  $errLog = Join-Path $env:TEMP "supabase-query-$PID.log"
  Write-Utf8NoBom -Path $sqlFile -Content $Sql
  $previous = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    $output = & $npxCmd --yes supabase@latest db query --linked --file $sqlFile --output-format json 2>$errLog
    $exitCode = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $previous
  }
  $errorText = if (Test-Path $errLog) { Get-Content -Raw $errLog } else { '' }
  Remove-Item -LiteralPath $sqlFile, $errLog -ErrorAction SilentlyContinue
  if ($exitCode -ne 0) {
    throw "Falló la consulta SQL:`n$($output -join "`n")`n$errorText"
  }
  $parsed = ($output -join "`n") | ConvertFrom-Json
  return @($parsed.rows)
}

function Qualify {
  param([string]$Table, [string]$TargetSchema)
  $name = $Table.Split('.')[1]
  return "$TargetSchema.$name"
}

$setupLines = @(
  "DROP SCHEMA IF EXISTS $schema CASCADE;",
  "CREATE SCHEMA $schema;"
)
foreach ($table in $tables) {
  $setupLines += "CREATE TABLE $(Qualify $table $schema) AS TABLE $table;"
}
Write-Utf8NoBom -Path $setupFile -Content ($setupLines -join "`n")

$restoreSetupLines = @(
  "DROP SCHEMA IF EXISTS $schema CASCADE;",
  "CREATE SCHEMA $schema;"
)
foreach ($table in $tables) {
  $restoreSetupLines += "CREATE TABLE $(Qualify $table $schema) (LIKE $table INCLUDING ALL);"
}
Write-Utf8NoBom -Path $restoreSetupFile -Content ($restoreSetupLines -join "`n")

$report = [ordered]@{
  startedAt = (Get-Date).ToString('o')
  schema    = $schema
  dumpFile  = $dumpFile
  tables    = @()
  success   = $false
}

try {
  Write-Host "1/5 Creando snapshot de $($tables.Count) tablas críticas..."
  Invoke-SqlFile -Path $setupFile | Out-Null

  Write-Host "2/5 Exportando backup a $dumpFile ..."
  $dumpLog = Join-Path $env:TEMP "supabase-dump-$PID.log"
  $previous = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    $dumpOutput = & $npxCmd --yes supabase@latest db dump --linked --data-only --schema $schema --file $dumpFile 2>$dumpLog
    $dumpExit = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $previous
  }
  $dumpError = if (Test-Path $dumpLog) { Get-Content -Raw $dumpLog } else { '' }
  Remove-Item -LiteralPath $dumpLog -ErrorAction SilentlyContinue
  if ($dumpExit -ne 0 -or -not (Test-Path $dumpFile)) {
    throw "Falló supabase db dump:`n$($dumpOutput -join "`n")`n$dumpError"
  }
  $dumpSize = (Get-Item $dumpFile).Length
  if ($dumpSize -lt 100) {
    throw "El backup generado es demasiado pequeño ($dumpSize bytes)."
  }
  Write-Host "    Backup generado: $dumpSize bytes"

  Write-Host '3/5 Eliminando el snapshot y recreando tablas vacías...'
  Invoke-SqlFile -Path $restoreSetupFile | Out-Null

  Write-Host '4/5 Restaurando el backup...'
  Invoke-SqlFile -Path $dumpFile | Out-Null

  Write-Host '5/5 Comparando filas y checksums...'
  $union = foreach ($table in $tables) {
    $copy = Qualify $table $schema
    $name = $table.Split('.')[1]
    @"
SELECT '$table' AS tbl,
       (SELECT count(*) FROM $table) AS source_rows,
       (SELECT count(*) FROM $copy) AS restored_rows,
       (SELECT md5(coalesce(string_agg(t::text, '' ORDER BY t::text), '')) FROM $table t) AS source_hash,
       (SELECT md5(coalesce(string_agg(t::text, '' ORDER BY t::text), '')) FROM $copy t) AS restored_hash
"@
  }
  $rows = Invoke-Sql -Sql (($union -join "`nUNION ALL`n") + ';')

  $failures = 0
  foreach ($row in $rows) {
    $match = ([int]$row.source_rows -eq [int]$row.restored_rows) -and
      ($row.source_hash -eq $row.restored_hash)
    if (-not $match) { $failures++ }
    $report.tables += [pscustomobject]@{
      table        = $row.tbl
      sourceRows   = [int]$row.source_rows
      restoredRows = [int]$row.restored_rows
      checksum     = if ($match) { 'OK' } else { 'MISMATCH' }
    }
  }

  $report.dumpBytes = $dumpSize
  $report.failures = $failures
  $report.success = ($failures -eq 0)

  $report.tables | Format-Table -AutoSize | Out-Host
  Write-Host ("Resultado: {0} tablas verificadas, {1} fallos." -f $report.tables.Count, $failures)

  if ($failures -gt 0) {
    throw "$failures tabla(s) no coinciden después de la restauración."
  }
} finally {
  try {
    Invoke-Sql -Sql "DROP SCHEMA IF EXISTS $schema CASCADE;" | Out-Null
  } catch {
    Write-Warning "No se pudo eliminar el esquema temporal $schema`: $_"
  }

  if (-not $KeepDump) {
    Remove-Item -LiteralPath $dumpFile, $setupFile, $restoreSetupFile -ErrorAction SilentlyContinue
  }

  $report.finishedAt = (Get-Date).ToString('o')
  $report | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $reportFile -Encoding UTF8
  Write-Host "Reporte: $reportFile"
}

if (-not $report.success) { exit 1 }
exit 0
