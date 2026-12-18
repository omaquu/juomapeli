@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Asenna Node.js 24 LTS ensin. & pause & exit /b 1)
if not exist node_modules\vite\bin\vite.js (
  call npm ci
  if errorlevel 1 (pause & exit /b 1)
)
if not exist dist\index.html (
  call npm run build
  if errorlevel 1 (pause & exit /b 1)
)
call npm run preview -- --host 127.0.0.1 --open
if errorlevel 1 pause
