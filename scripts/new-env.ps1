# Creates the .env file with your own random secrets. Values that are already there never change.

$envFile = Join-Path (Split-Path $PSScriptRoot -Parent) '.env'

function New-RandomBytes([int]$Count) {
    $bytes = New-Object byte[] $Count
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    return ,$bytes
}

$values = [ordered]@{
    DB_URL          = 'jdbc:postgresql://localhost:5432/crew_db'
    DB_USERNAME     = 'crew_app'
    DB_PASSWORD     = -join ((New-RandomBytes 24) | ForEach-Object { $_.ToString('x2') })
    SERVER_PORT     = '8081'
    COOKIE_SECURE   = 'false'
    SWAGGER_ENABLED = 'true'
    JWT_SECRET      = [Convert]::ToBase64String((New-RandomBytes 48)) # signs the login tokens
}

$text = if (Test-Path $envFile) { [IO.File]::ReadAllText($envFile) } else { '' }
$missing = $values.Keys | Where-Object { $text -notmatch "(?m)^$_=" }
if ($missing) {
    if ($text -and -not $text.EndsWith("`n")) { $text += "`n" }
    foreach ($name in $missing) { $text += "$name=$($values[$name])`n" }
    [IO.File]::WriteAllText($envFile, $text)
    Write-Host "Added to .env: $($missing -join ', ')"
}

# Only you, the administrators and Windows itself may open the file, not the other users of this computer.
# The two numbers are the names of "Administrators" and "SYSTEM" in every Windows language.
icacls $envFile /inheritance:r /grant:r "${env:USERDOMAIN}\${env:USERNAME}:(F)" '*S-1-5-32-544:(F)' '*S-1-5-18:(F)' | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Host 'Could not lock the .env file. Other users of this computer may read it.' -ForegroundColor Yellow }
