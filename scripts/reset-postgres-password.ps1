# Resets a forgotten "postgres" password on this PC, then runs setup-db.ps1.
# It stops PostgreSQL, changes only the password in single-user (offline) mode,
# and starts PostgreSQL again. Databases and data are not changed.
# Run it in a normal window, not as administrator (postgres refuses to run as admin).

$pg      = "$env:ProgramFiles\PostgreSQL\18"
$service = 'postgresql-x64-18'

function Set-PgService([string]$Action) {
    # Only starting and stopping the service needs administrator permission
    $command = "try { $Action-Service $service -ErrorAction Stop; exit 0 } catch { exit 1 }"
    try {
        $p = Start-Process powershell.exe -Verb RunAs -WindowStyle Hidden -Wait -PassThru -ErrorAction Stop `
            -ArgumentList '-NoProfile', '-Command', $command
        return ($p.ExitCode -eq 0)
    } catch { return $false }
}

function Read-Password([string]$Prompt) {
    $secure = Read-Host $Prompt -AsSecureString
    return (New-Object Net.NetworkCredential('', $secure)).Password
}

Write-Host ''
Write-Host 'Choose a NEW password for PostgreSQL (8 or more characters).' -ForegroundColor Cyan
Write-Host 'Use English letters, numbers and symbols, no spaces. Write it down somewhere safe.'
while ($true) {
    $first = Read-Password 'New password'
    if ($first -cnotmatch '^[\x21-\x7E]{8,}$') { Write-Host 'Too short, or has a space or special letter. Try again.' -ForegroundColor Yellow; continue }
    if ($first -cne (Read-Password 'Same password again')) { Write-Host 'They do not match. Try again.' -ForegroundColor Yellow; continue }
    break
}

Write-Host 'Stopping PostgreSQL... click Yes on the Windows prompt.'
if (-not (Set-PgService 'Stop')) { Write-Host 'RESET FAILED - could not stop PostgreSQL. Nothing was changed.' -ForegroundColor Red; exit 1 }

$changed = $false
try {
    $OutputEncoding = [Text.Encoding]::ASCII
    $sql = "ALTER ROLE postgres PASSWORD '" + $first.Replace("'", "''") + "'"
    # The two log settings keep the password out of all messages
    $output = $sql | & "$pg\bin\postgres.exe" --single -D "$pg\data" `
        -c log_statement=none -c log_min_error_statement=panic postgres 2>&1 | ForEach-Object { "$_" }
    $code = $LASTEXITCODE
    $problems = @($output | Where-Object { $_ -match 'ERROR:|FATAL:|PANIC:|not permitted' })
    $changed = ($code -eq 0 -and $problems.Count -eq 0)
    if (-not $changed) { Write-Host "postgres exit code: $code"; $problems | ForEach-Object { Write-Host $_ -ForegroundColor Red } }
} finally {
    Write-Host 'Starting PostgreSQL... click Yes on the Windows prompt.'
    $started = Set-PgService 'Start'
}

if (-not $started) { Write-Host 'PostgreSQL DID NOT START' -ForegroundColor Red; exit 1 }
if (-not $changed) { Write-Host 'RESET FAILED - the password was not changed' -ForegroundColor Red; exit 1 }
Write-Host 'PASSWORD CHANGED' -ForegroundColor Green

# Create the database now, so the password does not have to be typed again
$env:PGPASSWORD = $first
try { & (Join-Path $PSScriptRoot 'setup-db.ps1'); $result = $LASTEXITCODE } finally { Remove-Item Env:\PGPASSWORD }
exit $result
