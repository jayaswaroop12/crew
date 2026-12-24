# Moves the dates of the demo events and polls, so that the demo always shows events and polls of the coming days.
# It changes only the demo data of asha.demo, ravi.demo and meena.demo, through the normal API. The backend must run.
# The poll about weekends is made new with the same votes, because the options of a poll cannot change after a vote.
#
# For a demo today:         powershell -ExecutionPolicy Bypass -File .\scripts\refresh-demo.ps1
# For a demo on that day:   powershell -ExecutionPolicy Bypass -File .\scripts\refresh-demo.ps1 -DemoDay 2027-01-22
# Only show, do not change: add -Preview
param([datetime]$DemoDay = (Get-Date), [switch]$Preview)

$ErrorActionPreference = 'Stop'
$day = $DemoDay.Date
if ($day -lt (Get-Date).Date) { Write-Host 'The demo day is in the past.' -ForegroundColor Red; exit 1 }

$settings = @{}
Get-Content (Join-Path $PSScriptRoot '..\.env') | Where-Object { $_ -match '^\w+=' } | ForEach-Object {
    $name, $value = $_ -split '=', 2
    $settings[$name] = $value.Trim()
}
if (-not $settings.DEMO_PASSWORD) { Write-Host 'DEMO_PASSWORD is missing in the .env file.' -ForegroundColor Red; exit 1 }
$port = if ($settings.SERVER_PORT) { $settings.SERVER_PORT } else { '8081' }
$api = "http://localhost:$port/api"

# Sends one request. Text is read and written as UTF-8, so that signs such as the rupee sign stay correct.
function Invoke-Crew($method, $path, $body, $token) {
    $request = @{ Uri = "$api$path"; Method = $method; UseBasicParsing = $true; ContentType = 'application/json' }
    if ($token) { $request.Headers = @{ Authorization = "Bearer $token" } }
    if ($null -ne $body) { $request.Body = [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json $body -Depth 5)) }
    $answer = Invoke-WebRequest @request
    if ($answer.RawContentLength -gt 0) {
        # The variable is needed: Windows PowerShell gives a list as one piece, and this takes it apart
        $data = ConvertFrom-Json ([Text.Encoding]::UTF8.GetString($answer.RawContentStream.ToArray()))
        $data
    }
}

function Get-Token($person) {
    (Invoke-Crew POST '/auth/login' @{ email = "$person.demo@example.com"; password = $settings.DEMO_PASSWORD }).accessToken
}

# The first Saturday or Sunday that is at least so many days after the demo
function Get-Next($weekday, $days) {
    $date = $day.AddDays($days)
    while ($date.DayOfWeek -ne $weekday) { $date = $date.AddDays(1) }
    $date
}

$english = [Globalization.CultureInfo]::GetCultureInfo('en-US')
function Get-WeekendName($saturday) {
    $sunday = $saturday.AddDays(1)
    if ($saturday.Month -eq $sunday.Month) { "$($saturday.Day) and $($sunday.Day) $($sunday.ToString('MMMM', $english))" }
    else { "$($saturday.ToString('d MMMM', $english)) and $($sunday.ToString('d MMMM', $english))" }
}

function ConvertTo-ApiDate($date) { ([DateTimeOffset]$date).ToString('yyyy-MM-ddTHH:mm:sszzz') }
function Write-Change($title, $date) { Write-Host ("  {0,-46} {1}" -f $title, $date.ToString('ddd d MMM yyyy, HH:mm', $english)) }

try { $token = @{ asha = Get-Token 'asha'; ravi = Get-Token 'ravi'; meena = Get-Token 'meena' } }
catch { Write-Host "Logging in as the demo people did not work. Is the backend running? $_" -ForegroundColor Red; exit 1 }

$trekkers = Invoke-Crew GET '/communities' $null $token.asha | Where-Object name -eq 'Weekend Trekkers'
$bookClub = Invoke-Crew GET '/communities' $null $token.meena | Where-Object name -eq 'Book Club'
$bookDate = (Get-Next Saturday 8).AddHours(17)

$events = @(
    @{ Who = 'asha'; In = $trekkers.id; Title = 'Sunrise trek$'; Date = (Get-Next Sunday 2).AddHours(5.5) },
    @{ Who = 'asha'; In = $trekkers.id; Title = 'Planning dinner$'; Date = (Get-Next Saturday 5).AddHours(19) },
    @{ Who = 'meena'; In = $bookClub.id; Title = '\w+ book talk$'; Date = $bookDate
        NewTitle = "$($bookDate.ToString('MMMM', $english)) book talk" },
    @{ Who = 'asha'; In = $trekkers.id; Title = 'Sunrise photo walk$'; Date = (Get-Next Sunday 15).AddHours(6) }
)

Write-Host "Demo day: $($day.ToString('dddd d MMMM yyyy', $english))$(if ($Preview) { ' (only a preview, nothing changes)' })"
Write-Host 'Events'
foreach ($plan in $events) {
    $event = Invoke-Crew GET "/communities/$($plan.In)/events" $null $token[$plan.Who] |
        Where-Object title -match "^$($plan.Title)" | Select-Object -First 1
    if (-not $event) { Write-Host "  not found: $($plan.Title)" -ForegroundColor Yellow; continue }
    $title = if ($plan.NewTitle) { $plan.NewTitle } else { $event.title }
    Write-Change $title $plan.Date
    if ($Preview -or ([DateTimeOffset]$event.eventDate -eq [DateTimeOffset]$plan.Date -and $event.title -eq $title)) { continue }
    $null = Invoke-Crew PUT "/communities/$($plan.In)/events/$($event.id)" @{ title = $title; description = $event.description
        venue = $event.venue; eventDate = ConvertTo-ApiDate $plan.Date; budget = $event.budget } $token[$plan.Who]
}

Write-Host 'Polls'
$path = "/communities/$($trekkers.id)/polls"
$polls = Invoke-Crew GET $path $null $token.asha

$place = $polls | Where-Object question -like 'Where should we go in *' | Select-Object -First 1
if ($place) {
    $end = $day.AddDays(5).AddHours(20)
    Write-Change $place.question $end
    if (-not $Preview -and [DateTimeOffset]$place.deadline -ne [DateTimeOffset]$end) {
        $null = Invoke-Crew PUT "$path/$($place.id)" @{ question = $place.question; options = @($place.options.label)
            multipleChoice = $place.multipleChoice; anonymous = $place.anonymous; deadline = ConvertTo-ApiDate $end } $token.asha
    }
}

$weekends = $polls | Where-Object question -like 'Which weekends suit you*' | Select-Object -First 1
if ($weekends) {
    $end = $day.AddDays(3).AddHours(21)
    $saturday = Get-Next Saturday 14
    $names = @(0, 7, 14 | ForEach-Object { Get-WeekendName $saturday.AddDays($_) })
    Write-Change $weekends.question $end
    Write-Host "    $($names -join ', ')"
    $same = $weekends.options[0].label -eq $names[0] -and [DateTimeOffset]$weekends.deadline -eq [DateTimeOffset]$end
    if (-not $Preview -and -not $same) {
        $new = Invoke-Crew POST $path @{ question = $weekends.question; options = $names; multipleChoice = $true
            anonymous = $true; deadline = ConvertTo-ApiDate $end } $token.asha
        # Everyone votes for the same place in the list as before
        foreach ($person in 'asha', 'ravi', 'meena') {
            $mine = (Invoke-Crew GET "$path/$($weekends.id)" $null $token[$person]).myOptionIds
            $chosen = @(for ($i = 0; $i -lt $names.Count; $i++) { if ($weekends.options[$i].id -in $mine) { $new.options[$i].id } })
            if ($chosen) { $null = Invoke-Crew PUT "$path/$($new.id)/vote" @{ optionIds = $chosen } $token[$person] }
        }
        $null = Invoke-Crew DELETE "$path/$($weekends.id)" $null $token.asha
    }
}
if (-not $Preview) { Write-Host 'The demo data is ready.' -ForegroundColor Green }
