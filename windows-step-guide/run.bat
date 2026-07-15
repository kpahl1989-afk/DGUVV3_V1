@echo off
setlocal

cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
    echo Erstelle virtuelle Umgebung ^(einmalig^)...
    python -m venv .venv
    if errorlevel 1 (
        echo Fehler: Python wurde nicht gefunden. Bitte Python 3 von python.org installieren
        echo und beim Setup "Add python.exe to PATH" aktivieren.
        pause
        exit /b 1
    )
    ".venv\Scripts\python.exe" -m pip install --upgrade pip
    ".venv\Scripts\python.exe" -m pip install -r requirements.txt
)

".venv\Scripts\python.exe" app.py
pause
