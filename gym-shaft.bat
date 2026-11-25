@echo off
rem ==========================================================================
rem  Klinch - the gym of floors: dev server (port 8080) + browser on
rem  ?scene=shaft (the fall shaft: three floors, stairs, rungs, a jump).
rem ==========================================================================
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
    echo   [x] Node.js not found in PATH. Install it from https://nodejs.org/
    pause
    exit /b 1
)

start "" cmd /c "timeout /t 2 >nul & start http://localhost:8080/?scene=shaft"
node tools\dev-server.mjs --port=8080 --no-open
pause
endlocal
