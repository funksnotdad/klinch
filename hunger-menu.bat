@echo off
setlocal
cd /d "%~dp0"
node tools\dev-server.mjs --port=9394 --scene=hunger-menu %*
