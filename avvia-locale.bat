@echo off
rem GeoData Studio sul proprio computer (Windows). Richiede Node.js 22.13 o successivo: https://nodejs.org
setlocal
cd /d "%~dp0"
title GeoData Studio

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js non e' installato. Scaricalo da https://nodejs.org ^(versione LTS^), installalo e riapri questo file.
  echo.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Prima installazione: scarico i componenti necessari, qualche minuto...
  call npm ci --no-audit --no-fund
  if errorlevel 1 ( echo Installazione non riuscita. & pause & exit /b 1 )
)

if not exist dist\index.html (
  echo Preparo l'app...
  set "VITE_BACKEND=server"
  set "VITE_PROXY_URL=/proxy"
  call npm run build
  if errorlevel 1 ( echo Preparazione non riuscita. & pause & exit /b 1 )
)

if not exist dati\geodata.db (
  echo.
  echo Primo avvio: crea l'account amministratore.
  set /p "ADMIN_EMAIL=Email: "
  set /p "ADMIN_PASSWORD=Password (almeno 8 caratteri): "
)

set "DATA_DIR=%~dp0dati"
set "PUBLIC_DIR=%~dp0dist"
set "PORT=8080"
set "TRUST_PROXY=false"
set "NODE_NO_WARNINGS=1"

echo.
echo GeoData Studio: http://localhost:8080   ^(chiudi questa finestra per fermarlo^)
start "" http://localhost:8080
node server\server.mjs
pause
