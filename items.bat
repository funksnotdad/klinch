@echo off
rem ==========================================================================
rem  Klinch - the items editor (_utils/items): items, kits, stances, balance
rem  Starts the editor server and opens /_utils/items/ (saves js/ItemsData.js).
rem  Needs Node.js only - zero dependencies, same as the kit itself.
rem
rem    items.bat               -> port 8090 (or the next free one), opens browser
rem    items.bat 9100          -> custom port
rem    items.bat 9100 --no-open   -> do not open a browser
rem ==========================================================================
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
    echo.
    echo   [x] Node.js not found in PATH.
    echo       Install it from https://nodejs.org/ ^(LTS^) and run this file again.
    echo.
    pause
    exit /b 1
)

set "PORT_ARG="
set "OPEN_ARG="
for %%A in (%*) do (
    echo %%A | findstr /r "^[0-9][0-9]*$" >nul && set "PORT_ARG=--port=%%A"
    if /i "%%A"=="--no-open" set "OPEN_ARG=--no-open"
)

node _utils\editor\server.mjs %PORT_ARG% %OPEN_ARG% --open=/_utils/items/

if errorlevel 1 (
    echo.
    echo   [x] The server exited with an error - see the message above.
    pause
)
endlocal
