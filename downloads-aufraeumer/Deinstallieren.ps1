# Entfernt die taegliche Aufgabe und die installierten Dateien.
$ErrorActionPreference = 'SilentlyContinue'
Unregister-ScheduledTask -TaskName 'Downloads aufraeumen' -Confirm:$false
Remove-Item -LiteralPath (Join-Path $env:LOCALAPPDATA 'DownloadsAufraeumer') -Recurse -Force
Write-Host 'Downloads-Aufraeumer wurde entfernt. Dein Download-Ordner bleibt unveraendert.'
