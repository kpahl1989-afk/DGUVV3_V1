# Installiert den Downloads-Aufraeumer und richtet die taegliche Aufgabe ein.
param(
    [string]$Uhrzeit = '12:00'   # Taegliche Startzeit
)
$ErrorActionPreference = 'Stop'

$ziel = Join-Path $env:LOCALAPPDATA 'DownloadsAufraeumer'
New-Item -ItemType Directory -Path $ziel -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'DownloadsAufraeumen.ps1') -Destination $ziel -Force
$skript = Join-Path $ziel 'DownloadsAufraeumen.ps1'

$aktion = New-ScheduledTaskAction -Execute 'powershell.exe' `
    -Argument "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$skript`""
$ausloeser = New-ScheduledTaskTrigger -Daily -At $Uhrzeit
# StartWhenAvailable: war der PC zur Startzeit aus, wird es nachgeholt
$einstellungen = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
$benutzer = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName 'Downloads aufraeumen' -Action $aktion -Trigger $ausloeser `
    -Settings $einstellungen -Principal $benutzer `
    -Description 'Sortiert den Download-Ordner taeglich und verschiebt alte Dateien in den Papierkorb.' `
    -Force | Out-Null

Write-Host ''
Write-Host "Installiert nach: $ziel"
Write-Host "Aufgabe 'Downloads aufraeumen' laeuft taeglich um $Uhrzeit Uhr."
Write-Host "Einstellungen aendern: $skript (oben im Abschnitt EINSTELLUNGEN)"
Write-Host "Protokoll:            $(Join-Path $ziel 'protokoll.log')"
