@echo off
rem ==========================================================================
rem  Klinch - M20 hero window: bag, belt, hands, combos, journal: dev server (port 8080) + browser on ?scene=hero
rem  If 8080 is busy the server takes the next port - open that one with ?scene=hero.
rem ==========================================================================
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
    echo   [x] Node.js not found in PATH. Install it from https://nodejs.org/
    pause
    exit /b 1
)

start "" cmd /c "timeout /t 2 >nul & start http://localhost:8080/?scene=hero"
node tools\dev-server.mjs --port=8080 --no-open
pause
endlocal
