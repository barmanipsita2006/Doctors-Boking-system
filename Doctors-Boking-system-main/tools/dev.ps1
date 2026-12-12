$ErrorActionPreference = "Stop"
$projectRoot = Split-Path $PSScriptRoot -Parent
Set-Location $projectRoot

& "$PSScriptRoot\start-pg.cmd"

# Load .env into the process environment. Existing real environment variables win,
# so an explicit `setx GEMINI_API_KEY ...` or a CI secret still takes precedence.
$envFile = Join-Path $projectRoot ".env"
if (Test-Path $envFile) {
  foreach ($line in Get-Content $envFile) {
    if ($line -notmatch '^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') { continue }
    $name = $Matches[1]
    $value = $Matches[2].Trim()
    # Strip surrounding quotes, and trailing inline comments on unquoted values.
    if ($value -match '^(["''])(.*)\1$') {
      $value = $Matches[2]
    }
    else {
      $value = ($value -replace '\s+#.*$', '').Trim()
    }
    if ([string]::IsNullOrEmpty([Environment]::GetEnvironmentVariable($name, "Process"))) {
      [Environment]::SetEnvironmentVariable($name, $value, "Process")
    }
  }
}

$provider = $env:AI_PROVIDER
if ([string]::IsNullOrWhiteSpace($provider)) { $provider = "gemini" }

if ($provider -eq "gemini" -and [string]::IsNullOrWhiteSpace($env:GEMINI_API_KEY)) {
  throw "GEMINI_API_KEY is not set. Add it to .env (see .env.example) or as a Windows user environment variable."
}

Write-Host "AI provider: $provider"
& npx next dev
exit $LASTEXITCODE
