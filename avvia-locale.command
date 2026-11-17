#!/bin/sh
# GeoData Studio sul proprio computer (macOS / Linux). Richiede Node.js 22.13 o successivo: https://nodejs.org
cd "$(dirname "$0")" || exit 1

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js non è installato. Scaricalo da https://nodejs.org (versione LTS), installalo e riapri questo file."
  read -r _; exit 1
fi

# Nuova versione (file VERSIONE diverso da quello dell'ultima preparazione): si reinstalla e si riprepara
AGGIORNA=
cmp -s VERSIONE dist/VERSIONE || { AGGIORNA=1; rm -rf dist; }
[ -d node_modules ] || AGGIORNA=1

if [ -n "$AGGIORNA" ]; then
  echo "Installazione o aggiornamento: scarico i componenti necessari, qualche minuto..."
  npm ci --no-audit --no-fund || { echo "Installazione non riuscita."; read -r _; exit 1; }
fi

if [ ! -f dist/index.html ]; then
  echo "Preparo l'app..."
  VITE_BACKEND=server VITE_PROXY_URL=/proxy npm run build || { echo "Preparazione non riuscita."; read -r _; exit 1; }
  cp VERSIONE dist/VERSIONE
fi

if [ ! -f dati/geodata.db ]; then
  echo
  echo "Primo avvio: crea l'account amministratore."
  printf "Email: "; read -r ADMIN_EMAIL
  printf "Password (almeno 8 caratteri): "; stty -echo 2>/dev/null; read -r ADMIN_PASSWORD; stty echo 2>/dev/null; echo
  export ADMIN_EMAIL ADMIN_PASSWORD
fi

export DATA_DIR="$PWD/dati" PUBLIC_DIR="$PWD/dist" PORT=8080 TRUST_PROXY=false NODE_NO_WARNINGS=1
echo
echo "GeoData Studio: http://localhost:8080   (chiudi questa finestra per fermarlo)"
( sleep 2; (open http://localhost:8080 || xdg-open http://localhost:8080) >/dev/null 2>&1 ) &
node server/server.mjs
