# MediAI — local PostgreSQL helper (no admin rights required)
# Usage:  .\tools\db.ps1 start | stop | status
param([string]$command = "start")

$toolsDir = $PSScriptRoot
$pgBin = Get-ChildItem (Join-Path $toolsDir "postgresql") -Directory | Select-Object -First 1
$bin = Join-Path $pgBin.FullName "bin"
$data = Join-Path $toolsDir "pgdata"
$log = Join-Path $toolsDir "pg.log"

switch ($command) {
  "start" {
    & "$bin\pg_ctl.exe" -D $data status *> $null
    if ($LASTEXITCODE -eq 0) {
      Write-Output "PostgreSQL is already running"
      break
    }
    & "$bin\pg_ctl.exe" -D $data -l $log -o "-p 5433 -c listen_addresses=127.0.0.1" start 2>&1 | Write-Output
  }
  "stop" {
    & "$bin\pg_ctl.exe" -D $data stop 2>&1 | Write-Output
  }
  "status" {
    & "$bin\pg_ctl.exe" -D $data status 2>&1 | Write-Output
  }
}
