# Creates the crew_app user and the crew_db database, and writes the .env file.
# Safe to run again: it keeps an existing .env and an existing database.
# psql itself asks for the "postgres" password. This script never sees or saves it.

$root    = Split-Path $PSScriptRoot -Parent
$envFile = Join-Path $root '.env'
$psql    = "$env:ProgramFiles\PostgreSQL\18\bin\psql.exe"

if (Test-Path $envFile) {
    # Reuse the password that is already saved
    $line = Get-Content $envFile | Where-Object { $_ -match '^DB_PASSWORD=' } | Select-Object -First 1
    $appPassword = $line -replace '^DB_PASSWORD=', ''
} else {
    # Make a strong random password (48 hex characters)
    $bytes = New-Object byte[] 24
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $appPassword = -join ($bytes | ForEach-Object { $_.ToString('x2') })
    $text = "DB_URL=jdbc:postgresql://localhost:5432/crew_db`nDB_USERNAME=crew_app`nDB_PASSWORD=$appPassword`nSERVER_PORT=8081`nCOOKIE_SECURE=false`nSWAGGER_ENABLED=true`n"
    [IO.File]::WriteAllText($envFile, $text)
}

# Add a random key for signing login tokens, if there is none yet
if (-not (Select-String -Path $envFile -Pattern '^JWT_SECRET=' -Quiet)) {
    $key = New-Object byte[] 48
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($key)
    [IO.File]::AppendAllText($envFile, "JWT_SECRET=$([Convert]::ToBase64String($key))`n")
}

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
