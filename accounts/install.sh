#!/usr/bin/env bash
# Raidbound accounts: install on kilo04. Run from the folder that holds accounts.js:  bash install.sh
set -e
DEST=/home/dude/raidbound-accounts
if ! command -v node >/dev/null; then echo "Installing Node.js..."; sudo apt-get update && sudo apt-get install -y nodejs; fi
echo "Node $(node -v)"
mkdir -p "$DEST/data"
cp accounts.js "$DEST/"
sudo cp raidbound-accounts.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now raidbound-accounts
sudo systemctl restart raidbound-accounts
sleep 1
curl -s http://127.0.0.1:8787/api/health && echo "  <- accounts server is up"
echo
echo "Now make it public with Tailscale Funnel:"
echo "  sudo tailscale funnel --bg 8787"
echo "  tailscale funnel status"
echo "Send Claude the https://....ts.net address it shows."
