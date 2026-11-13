@echo off
rem ==========================================================================
rem  Klinch - M03 exploration gym: dev server (port 8080) + browser on ?scene=explore
rem  If 8080 is busy the server takes the next port - open that one with ?scene=explore.
rem ==========================================================================
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
    echo   [x] Node.js not found in PATH. Install it from https://nodejs.org/
    pause
    exit /b 1
)

start "" cmd /c "timeout /t 2 >nul & start http://localhost:8080/?scene=explore"
node tools\dev-server.mjs --port=8080 --no-open
pause
endlocal
