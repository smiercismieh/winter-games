#!/bin/bash
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v node >/dev/null; then
  echo "Brakuje Node.js. Zainstaluj wersję LTS z https://nodejs.org i uruchom ten plik ponownie."
  open "https://nodejs.org"
  read -r -p "Enter zamyka okno."
  exit 1
fi
if [ ! -d node_modules/ws ] || [ ! -d node_modules/qrcode-generator ]; then
  npm install --omit=dev || { read -r -p "Nie udało się pobrać pakietów. Sprawdź internet. Enter zamyka okno."; exit 1; }
fi
npm start
