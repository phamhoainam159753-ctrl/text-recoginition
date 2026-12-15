@echo off
cd /d "%~dp0"
title SmartOCR XLA

echo Dang khoi dong SmartOCR XLA tai http://localhost:3000 ...
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000"

if exist ".next\BUILD_ID" (
  call npm run start
) else (
  call npm run build && call npm run start
)

pause
