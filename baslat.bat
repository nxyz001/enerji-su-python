@echo off
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" (
    set "PY=.venv\Scripts\python.exe"
) else (
    set "PY=python"
)
echo Ev Enerji ve Su Rehberi baslatiliyor: http://127.0.0.1:8000
start "" http://127.0.0.1:8000
"%PY%" app.py
pause
