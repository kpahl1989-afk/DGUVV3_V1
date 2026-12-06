@echo off
echo Testlauf - es wird NICHTS veraendert, nur angezeigt:
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0DownloadsAufraeumen.ps1" -DryRun
pause
