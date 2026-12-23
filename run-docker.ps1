# Starts all of Crew in Docker: the database, the backend and the website. Docker Desktop must be open.
# Stop it with:       .\run-docker.ps1 down
# Read the messages:  .\run-docker.ps1 logs backend
param([Parameter(ValueFromRemainingArguments = $true)][string[]]$ComposeArgs)

$ready = docker version --format '{{.Server.Version}}' 2>$null
if (-not $ready) { Write-Host 'Docker does not answer. Open Docker Desktop, wait a moment and try again.' -ForegroundColor Red; exit 1 }

& (Join-Path $PSScriptRoot 'scripts\new-env.ps1')

$start = -not $ComposeArgs
if ($start) { $ComposeArgs = @('up', '--build', '--detach', '--wait') }
docker compose --project-directory $PSScriptRoot @ComposeArgs
$result = $LASTEXITCODE

if ($start -and $result -eq 0) { Write-Host 'CREW IS READY: http://localhost:3000' -ForegroundColor Green }
exit $result
