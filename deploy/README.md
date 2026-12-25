# Deploy B5 · نَشْرُ الخَطِّ ٥ (WBS 5.2, 5.3, 5.5)

**The idea:** the VPS in Cairo (Link Datacenter) is only a doorway: HTTPS, the sign-in gate, and one end of a WireGuard tunnel. The home PC opens the tunnel itself, so nothing is opened on the home router. **Messages never leave the PC.**

الخَادِمُ فِي القَاهِرَةِ بَابٌ فَقَطْ: HTTPS وَبَوَّابَةُ الدُّخُولِ وَطَرَفُ النَّفَقِ. وَحَاسُوبُ البَيْتِ هُوَ الَّذِي يَفْتَحُ النَّفَقَ، فَلَا يُفْتَحُ شَيْءٌ فِي الرَّاوْتَرِ، وَلَا تَخْرُجُ رِسَالَةٌ مِنَ الحَاسُوبِ.

```
iPhone / work Chrome ──HTTPS──▶ VPS (Caddy ─ gate 127.0.0.1:9080) ──WireGuard 10.66.0.1 ◀── PC 10.66.0.2 (Salma screen :8787)
```

## Order of steps
1. **Buy the VPS (5.1):** Ubuntu 24.04, 1 vCPU, 1–2 GB RAM, 20 GB disk, one public IPv4, UDP 51820 allowed. Make a login user and add **your SSH key** to it.
2. **At Hostinger:** add an A record, `whatsupsalma` → the VPS IPv4. Nothing else changes there.
3. **On the VPS:** copy this repository there (or `git clone` it), then:
   ```bash
   sudo SALMA_ADMIN=<your user> bash deploy/vps/setup.sh
   ```
   It turns on automatic security updates, keys-only SSH (only when your key is there, so you cannot be locked out), the firewall (22, 80, 443 and 51820/udp only) and fail2ban. Then it installs WireGuard, Node 22, the sign-in gate as a locked-down service, and Caddy with automatic HTTPS. At the end it prints the server's tunnel key.
4. **On the home PC** (PowerShell as administrator, after installing [WireGuard for Windows](https://www.wireguard.com/install/)):
   ```powershell
   .\deploy\pc\salma-tunnel.ps1 -Server <VPS IPv4> -ServerKey <server key>
   ```
   It prints the PC's tunnel key. It also adds one firewall rule: port 8787, reachable from 10.66.0.1 only.
5. **On the VPS:** `sudo bash deploy/vps/add-pc.sh <PC key>`. Then `curl http://10.66.0.2:8787/tv/` should answer **403**, which means the PC was reached and it wants the screen key.
6. **The screen key and the app key:** copy the contents of `tv-token` and `app-key` from the PC's Salma data folder into `/etc/caddy/salma-tv.env` as `SALMA_TV_KEY=…` and `SALMA_APP_KEY=…`, then `sudo systemctl restart caddy`. Copy it over SSH; never paste it in a chat.
7. **Sign-in setup:** `sudo -u salma-gw SALMA_GW_DIR=/var/lib/salma-gateway node --experimental-strip-types /opt/salma/gateway/cli.ts init`. Open the printed link on the iPhone within 30 minutes.

## What the doorway does
- `/login`, `/setup`, `/account` and `/auth/*` go to the sign-in gate.
- Everything else is checked by the gate first (`forward_auth`). It then goes through the tunnel with the screen key added; the browser's cookie and the extension's key are removed.
- PC off or tunnel down: a page says «سَلْمَى فِي البَيْتِ لَا تُجِيبُ».
- Not signed in: the gate sends browser pages to `/login`. The Chrome extension's feed and scripts get a plain 401.

## Gate G1, security tests (5.6)
First run `sudo bash deploy/vps/check.sh [extension key]` on the VPS. It checks the listening ports, firewall, SSH, forwarding, HTTPS, HSTS, the redirects, the tunnel handshake, and the extension key's reach. Then check by hand. Before the owner uses it outside the house:
- the TLS scan (SSL Labs) grades A or A+;
- a port scan from outside shows only 22, 80, 443 and 51820/udp;
- `/tv/`, `/tv/state` and `/tv/archive/*` without signing in give 302 or 401;
- the extension key reaches `/tv/ext/tasks` and nothing else;
- 5 wrong sign-ins lock for 15 minutes;
- with the PC off, the offline page shows;
- the ASVS L2 checklist is gone through once, plus a short manual test.
