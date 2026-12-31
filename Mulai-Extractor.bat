@echo off
set PROJECT_DIR=%~dp0
cd /d %PROJECT_DIR%

echo Starting TKA Extractor Services...

start "FastAPI Worker" cmd /k "cd python-worker && .venv\Scripts\activate && py -m uvicorn main:app --port 8000 --reload"

timeout /t 5

start "Cloudflare Tunnel Sync" cmd /k "cd python-worker && .venv\Scripts\activate && python start_tunnel.py"

echo Services are starting in separate windows.
pause
