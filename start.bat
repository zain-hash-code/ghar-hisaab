@echo off
title Ghar Hisaab
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install the LTS version from https://nodejs.org and run this again.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing for the first time. This takes a few minutes...
  call npm install
  if errorlevel 1 ( pause & exit /b 1 )
)

if not exist .next\BUILD_ID (
  echo Building the app for the first time...
  call npm run build
  if errorlevel 1 ( pause & exit /b 1 )
)

rem Open the browser as soon as the app answers.
start "" /min powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 90;$i++){try{Invoke-WebRequest -UseBasicParsing http://127.0.0.1:3000 -TimeoutSec 2 | Out-Null; break}catch{Start-Sleep 1}}; Start-Process http://127.0.0.1:3000"

echo.
echo Ghar Hisaab is running at http://127.0.0.1:3000
echo Keep this window open while you use the app. Close it to stop.
echo.
call npm start
