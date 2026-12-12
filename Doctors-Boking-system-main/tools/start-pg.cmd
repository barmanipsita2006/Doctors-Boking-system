@echo off
REM MediAI — start portable PostgreSQL (runs outside the agent shell job object)
REM Paths are resolved relative to this script so the repo can live anywhere.
setlocal
set "TOOLS_DIR=%~dp0"
set "PGROOT=%TOOLS_DIR%postgresql"
set "PGDATA=%TOOLS_DIR%pgdata"
set "PGLOG=%TOOLS_DIR%pg.log"

set PGBIN=
for /d %%D in ("%PGROOT%\*") do if not defined PGBIN set PGBIN=%%~fD\bin

if not defined PGBIN (
  echo ERROR: no PostgreSQL install found under "%PGROOT%". 1>&2
  exit /b 1
)
if not exist "%PGDATA%" (
  echo ERROR: data directory "%PGDATA%" not found. 1>&2
  exit /b 1
)

"%PGBIN%\pg_ctl.exe" -D "%PGDATA%" status >nul 2>&1
if %ERRORLEVEL% EQU 0 exit /b 0
"%PGBIN%\pg_ctl.exe" -D "%PGDATA%" -l "%PGLOG%" -o "-p 5433 -c listen_addresses=127.0.0.1" start
endlocal
