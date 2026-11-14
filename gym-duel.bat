@echo off
rem ==========================================================================
rem  Klinch - M18 fight gym «Distance»: dev server (port 8080) + browser on ?scene=duel
rem  If 8080 is busy the server takes the next port - open that one with ?scene=duel.
rem ==========================================================================
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
    echo   [x] Node.js not found in PATH. Install it from https://nodejs.org/
    pause
    exit /b 1
)

start "" cmd /c "timeout /t 2 >nul & start http://localhost:8080/?scene=duel"
node tools\dev-server.mjs --port=8080 --no-open
pause
endlocal
