@echo off
REM Erstellt eine eigenstaendige Windows-.exe (muss unter Windows ausgefuehrt werden).
setlocal

cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
    echo Bitte zuerst run.bat einmal ausfuehren, um die Umgebung einzurichten.
    pause
    exit /b 1
)

".venv\Scripts\python.exe" -m pip install pyinstaller
".venv\Scripts\python.exe" -m PyInstaller --noconfirm --onefile --windowed --name "AnleitungsErsteller" app.py

echo.
echo Fertig. Die exe liegt in dist\AnleitungsErsteller.exe
pause
