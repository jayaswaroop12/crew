# Starts the backend with Java 25. Stop it with Ctrl+C.
# Extra words are passed to Maven, for example: .\run-backend.ps1 test
param([Parameter(ValueFromRemainingArguments = $true)][string[]]$MavenArgs)

# Use Java 25 in this window only, so your other Java 21 projects are not affected
$jdk = Get-ChildItem "$env:ProgramFiles\Eclipse Adoptium" -Directory -Filter 'jdk-25*' |
    Sort-Object Name | Select-Object -Last 1
if (-not $jdk) { Write-Host 'Java 25 was not found' -ForegroundColor Red; exit 1 }
$env:JAVA_HOME = $jdk.FullName

if (-not $MavenArgs) { $MavenArgs = @('spring-boot:run') }

Push-Location (Join-Path $PSScriptRoot 'backend')
try { & .\mvnw.cmd @MavenArgs } finally { Pop-Location }
exit $LASTEXITCODE
