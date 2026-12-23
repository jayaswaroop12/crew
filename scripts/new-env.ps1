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
