Raidbound accounts server (log-in and cloud saves) - setup on kilo04

1. Copy this whole "accounts" folder to kilo04 (MobaXterm SFTP is fine), for example to ~/accounts-setup
2. On kilo04:
     cd ~/accounts-setup
     bash install.sh
   It installs Node.js if needed, copies the server to /home/dude/raidbound-accounts,
   and starts it as a service (raidbound-accounts) that restarts on its own and on boot.
3. Make it public with Tailscale Funnel (HTTPS, no router ports to open):
     sudo tailscale funnel --bg 8787
   The first time, Tailscale may print a link to turn Funnel on for your tailnet: open it and approve.
4. Get the address:
     tailscale funnel status
   It looks like https://kilo04.something.ts.net
5. Send that address to Claude, who switches log-in on in the game.

Handy commands
  sudo systemctl status raidbound-accounts       is it running?
  sudo journalctl -u raidbound-accounts -f       live log
  curl http://127.0.0.1:8787/api/health          should answer {"ok":true}

Data: /home/dude/raidbound-accounts/data  (users/ and saves/; each save also keeps the previous version as *.prev.json)
Back this folder up now and then. Passwords are stored only as scrypt hashes.

Updating (new features need the newest accounts.js)
  On kilo04, one line:
     curl -fsSL https://raidbound.onrender.com/server-update/accounts.js -o /home/dude/raidbound-accounts/accounts.js && sudo systemctl restart raidbound-accounts
  Then check: curl http://127.0.0.1:8787/api/health   -> {"ok":true,"v":2}
  Your users and saves stay where they are. New data folders (social, trades, boards, ranked.json) appear by themselves.
