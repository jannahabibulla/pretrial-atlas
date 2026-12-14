#!/bin/zsh
# Double-click this file to start Pretrial Atlas, then use it in your web browser.
# Keep the Terminal window open while you use the app; close it to stop the app.
cd "$(dirname "$0")"
if [ ! -d node_modules ]; then
  echo "First run: installing the app's parts (takes a minute)…"
  npm install || { echo "Install failed. Is Node.js installed? Get it from nodejs.org"; read; exit 1; }
fi
if lsof -iTCP:3155 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Pretrial Atlas is already running."
  open "http://localhost:3155"
  exit 0
fi
echo "Starting Pretrial Atlas… your browser will open in a few seconds."
(sleep 6; open "http://localhost:3155") &
npm run dev -- -p 3155
