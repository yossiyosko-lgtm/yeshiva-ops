@echo off
cd /d "%~dp0"
if not exist "node_modules\vite" call npm.cmd ci
if not exist "dist\index.html" call npm.cmd run build
call npm.cmd run preview -- --host 127.0.0.1 --port 4173 --strictPort --open
pause
