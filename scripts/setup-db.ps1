# Creates the crew_app user and the crew_db database, and writes the .env file.
# Safe to run again: it keeps an existing .env and an existing database.
# psql itself asks for the "postgres" password. This script never sees or saves it.

$root    = Split-Path $PSScriptRoot -Parent
$envFile = Join-Path $root '.env'
$psql    = "$env:ProgramFiles\PostgreSQL\18\bin\psql.exe"

& (Join-Path $PSScriptRoot 'new-env.ps1')
$line = Get-Content $envFile | Where-Object { $_ -match '^DB_PASSWORD=' } | Select-Object -First 1
$appPassword = $line -replace '^DB_PASSWORD=', ''

if (-not $appPassword) { Write-Host 'DB_PASSWORD is missing in .env' -ForegroundColor Red; exit 1 }

# reset-postgres-password.ps1 sets PGPASSWORD, and then psql does not ask
if (-not $env:PGPASSWORD) {
    Write-Host ''
    Write-Host 'Type your PostgreSQL "postgres" password and press Enter.' -ForegroundColor Cyan
    Write-Host '(Nothing appears while you type. That is normal.)'
}

# The password goes through an environment variable, so it is not visible in the command line
$env:CREW_DB_PASSWORD = $appPassword
& $psql -h localhost -U postgres -d postgres -v ON_ERROR_STOP=1 -f (Join-Path $PSScriptRoot 'setup-db.sql')
$result = $LASTEXITCODE
Remove-Item Env:\CREW_DB_PASSWORD

if ($result -eq 0) { Write-Host 'DATABASE READY' -ForegroundColor Green }
else { Write-Host 'DATABASE SETUP FAILED - read the message above' -ForegroundColor Red }
exit $result
