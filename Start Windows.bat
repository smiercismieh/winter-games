@echo off
cd /d "%~dp0"
title GORLICJADA
where node >nul 2>nul
if errorlevel 1 (
  echo Brakuje Node.js. Zainstaluj wersje LTS z https://nodejs.org i uruchom ten plik ponownie.
  start "" https://nodejs.org
  pause
  exit /b 1
)
if not exist node_modules\ws goto install
if not exist node_modules\qrcode-generator goto install
rem Szybki kanal do gry po Wi-Fi. Bez niego gra tez dziala.
if not exist node_modules\node-datachannel call npm install --omit=dev
goto run
:install
call npm install --omit=dev
if errorlevel 1 (
  echo Nie udalo sie pobrac pakietow. Sprawdz internet.
  pause
  exit /b 1
)
:run
chcp 65001 >nul
call npm start
pause
