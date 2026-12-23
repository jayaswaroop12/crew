# Shows the newest rows of crew_db and refreshes every 2 seconds. New or changed rows turn green.
# It only reads. Stop it with Ctrl+C.
# Run: powershell -ExecutionPolicy Bypass -File .\scripts\watch-data.ps1

$envFile = Join-Path $PSScriptRoot '..\.env'
$settings = @{}
Get-Content $envFile | Where-Object { $_ -match '^\w+=' } | ForEach-Object {
    $name, $value = $_ -split '=', 2
    $settings[$name] = $value
}
$env:PGPASSWORD = $settings.DB_PASSWORD
$env:PGCLIENTENCODING = 'UTF8'
$env:PGOPTIONS = '-c default_transaction_read_only=on' # PostgreSQL itself refuses any change
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$psql = Get-ChildItem "$env:ProgramFiles\PostgreSQL\*\bin\psql.exe" | Select-Object -Last 1 -ExpandProperty FullName

# Each table: a title, the column widths, and the query. Password hashes are never shown.
$views = @(
    @{ Title = 'users (newest 5)'; Head = 'id', 'name', 'email'; Width = 5, 16, 30
        Sql = 'SELECT id, name, email FROM users ORDER BY id DESC LIMIT 5' },
    @{ Title = 'rsvps (latest change first)'; Head = 'id', 'user', 'event', 'status'; Width = 5, 16, 20, 10
        Sql = 'SELECT r.id, u.name, e.title, r.status FROM rsvps r JOIN users u ON u.id = r.user_id
               JOIN events e ON e.id = r.event_id ORDER BY r.updated_at DESC LIMIT 6' },
    @{ Title = 'notifications (newest 5)'; Head = 'id', 'for', 'message', 'read'; Width = 5, 16, 44, 5
        Sql = 'SELECT n.id, u.name, n.message, n.is_read FROM notifications n JOIN users u ON u.id = n.user_id
               ORDER BY n.id DESC LIMIT 5' },
    @{ Title = 'activity_log (newest 5)'; Head = 'id', 'user', 'action'; Width = 5, 16, 44
        Sql = 'SELECT a.id, u.name, a.action FROM activity_log a JOIN users u ON u.id = a.user_id
               ORDER BY a.id DESC LIMIT 5' },
    @{ Title = 'audit_log (newest 6 security events)'; Head = 'id', 'event', 'user', 'address', 'details'; Width = 5, 21, 6, 16, 50
        Sql = 'SELECT id, event, user_id, ip_address, details FROM audit_log ORDER BY id DESC LIMIT 6' }
)

# Makes every column the same width, so the rows line up.
function Format-Row($cells, $widths) {
    $parts = for ($i = 0; $i -lt $widths.Count; $i++) {
        $text = [string]$cells[$i]
        if ($text.Length -gt $widths[$i]) { $text = $text.Substring(0, $widths[$i] - 1) + '~' }
        $text.PadRight($widths[$i])
    }
    $parts -join ' '
}

$changedAt = @{} # row text -> when it first appeared
$firstRound = $true
while ($true) {
    $lines = @()
    $seen = @{} # only the rows of this round, so a row that changes back turns green again
    foreach ($view in $views) {
        $lines += @{ Text = ''; Color = 'Gray' }
        $lines += @{ Text = $view.Title; Color = 'Yellow' }
        $lines += @{ Text = (Format-Row $view.Head $view.Width); Color = 'DarkGray' }
        $rows = & $psql -h localhost -U $settings.DB_USERNAME -d crew_db -At -F "`t" -c $view.Sql
        foreach ($row in $rows) {
            $key = $view.Title + $row
            $seen[$key] = if ($changedAt.ContainsKey($key)) { $changedAt[$key] }
                elseif ($firstRound) { [datetime]::MinValue } else { Get-Date }
            $isNew = ((Get-Date) - $seen[$key]).TotalSeconds -lt 20
            $lines += @{ Text = (Format-Row ($row -split "`t") $view.Width); Color = $(if ($isNew) { 'Green' } else { 'White' }) }
        }
    }
    $changedAt = $seen
    $firstRound = $false
    Clear-Host
    Write-Host "LIVE DATA in PostgreSQL, database crew_db    $(Get-Date -Format 'HH:mm:ss')" -ForegroundColor Cyan
    foreach ($line in $lines) { Write-Host $line.Text -ForegroundColor $line.Color }
    Start-Sleep -Seconds 2
}
