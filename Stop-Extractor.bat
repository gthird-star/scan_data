@echo off
echo Stopping TKA Extractor Services...

:: Kill cloudflared processes
taskkill /f /im cloudflared.exe >nul 2>&1

:: Kill Python processes running FastAPI / uvicorn / start_tunnel.py on port 8000
for /f "tokens=5" %%a in ('netstat -a -n -o ^| findstr :8000') do (
    taskkill /f /pid %%a >nul 2>&1
)

:: Kill any lingering uvicorn or python worker tasks
taskkill /f /fi "WINDOWTITLE eq FastAPI Worker*" >nul 2>&1
taskkill /f /fi "WINDOWTITLE eq Cloudflare Tunnel Sync*" >nul 2>&1

echo All extractor services stopped successfully.
pause
