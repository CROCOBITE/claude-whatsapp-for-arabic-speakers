#!/usr/bin/env bash
# B5 WBS 5.2 + 5.3: harden a fresh Ubuntu 24.04 VPS (Link Datacenter, Cairo)
# and make it Salma's encrypted doorway. It stores no messages: they stay on
# the home PC, reached through the WireGuard tunnel the PC opens.
#
#   sudo SALMA_ADMIN=youruser bash setup.sh
#
# Safe to run again. It turns SSH passwords off ONLY when the admin user
# already has an SSH key, so it can never lock you out.
set -euo pipefail

DOMAIN="${SALMA_DOMAIN:-whatsupsalma.crocobite.com}"
ADMIN="${SALMA_ADMIN:?set SALMA_ADMIN to your login user (not root)}"
WG_PORT="${SALMA_WG_PORT:-51820}"
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"

[ "$(id -u)" -eq 0 ] || { echo "run with sudo"; exit 1; }
. /etc/os-release
[ "${ID:-}" = "ubuntu" ] || { echo "Ubuntu 24.04 expected, found ${PRETTY_NAME:-?}"; exit 1; }
id "$ADMIN" >/dev/null 2>&1 || { echo "user $ADMIN does not exist"; exit 1; }

say() { printf '\n== %s\n' "$*"; }

say "1/7 updates (and automatic security updates)"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get -y -q upgrade
apt-get -y -q install unattended-upgrades fail2ban ufw wireguard curl gnupg debian-keyring debian-archive-keyring apt-transport-https
dpkg-reconfigure -f noninteractive unattended-upgrades

say "2/7 SSH: keys only, no root"
KEYS="$(getent passwd "$ADMIN" | cut -d: -f6)/.ssh/authorized_keys"
if [ -s "$KEYS" ]; then
  install -m 644 /dev/stdin /etc/ssh/sshd_config.d/10-salma.conf <<CONF
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
AllowUsers $ADMIN
MaxAuthTries 3
CONF
  sshd -t && systemctl reload ssh
  echo "SSH passwords are off. Keep this terminal open and test a new login before closing it."
else
  echo "!! $KEYS is empty: SSH passwords stay ON until you add your key, then run this script again."
fi

say "3/7 firewall: 22, 80, 443 and the tunnel only"
ufw default deny incoming
ufw default allow outgoing
ufw limit 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow "$WG_PORT"/udp
ufw --force enable

say "4/7 fail2ban for SSH"
install -m 644 /dev/stdin /etc/fail2ban/jail.d/salma.conf <<'CONF'
[sshd]
enabled = true
maxretry = 5
findtime = 15m
bantime = 1h
CONF
systemctl restart fail2ban

say "5/7 WireGuard: this server is 10.66.0.1, the home PC will be 10.66.0.2"
umask 077
mkdir -p /etc/wireguard
[ -s /etc/wireguard/server.key ] || wg genkey > /etc/wireguard/server.key
wg pubkey < /etc/wireguard/server.key > /etc/wireguard/server.pub
if [ ! -s /etc/wireguard/wg0.conf ]; then
  cat > /etc/wireguard/wg0.conf <<CONF
[Interface]
Address = 10.66.0.1/24
ListenPort = $WG_PORT
PrivateKey = $(cat /etc/wireguard/server.key)
# The home PC is added by add-pc.sh. No forwarding: the tunnel reaches the PC only.
CONF
fi
systemctl enable --now wg-quick@wg0
umask 022

say "6/7 Node 22 and the sign-in gate (gateway/)"
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get -y -q install nodejs
fi
id salma-gw >/dev/null 2>&1 || useradd --system --home /var/lib/salma-gateway --shell /usr/sbin/nologin salma-gw
install -d -m 700 -o salma-gw -g salma-gw /var/lib/salma-gateway
install -d -m 755 /opt/salma
rsync -a --delete --exclude node_modules --exclude tests "$REPO/gateway/" /opt/salma/gateway/ 2>/dev/null || { rm -rf /opt/salma/gateway; cp -r "$REPO/gateway" /opt/salma/gateway; rm -rf /opt/salma/gateway/node_modules /opt/salma/gateway/tests; }
(cd /opt/salma/gateway && npm ci --omit=dev --no-audit --no-fund)
install -m 644 "$HERE/salma-gateway.service" /etc/systemd/system/salma-gateway.service
systemctl daemon-reload
systemctl enable --now salma-gateway

say "7/7 Caddy (automatic HTTPS) for $DOMAIN"
if ! command -v caddy >/dev/null; then
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -q && apt-get -y -q install caddy
fi
install -d -m 755 /srv/salma
install -m 644 "$HERE/offline.html" /srv/salma/offline.html
sed "s/whatsupsalma.crocobite.com/$DOMAIN/" "$HERE/Caddyfile" > /etc/caddy/Caddyfile
install -d -m 755 /etc/systemd/system/caddy.service.d
if [ ! -s /etc/caddy/salma-tv.env ]; then
  printf "SALMA_TV_KEY=\nSALMA_APP_KEY=\n" > /etc/caddy/salma-tv.env
fi
chmod 600 /etc/caddy/salma-tv.env; chown caddy:caddy /etc/caddy/salma-tv.env
printf '[Service]\nEnvironmentFile=/etc/caddy/salma-tv.env\n' > /etc/systemd/system/caddy.service.d/salma.conf
systemctl daemon-reload
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
systemctl restart caddy

say "done"
echo "Server tunnel key (give it to the PC script):  $(cat /etc/wireguard/server.pub)"
echo "Next:"
echo "  1. DNS at Hostinger: A record  ${DOMAIN%%.*} -> this server's public IPv4."
echo "  2. On the home PC: deploy/pc/salma-tunnel.ps1 -Server <this IP> -ServerKey <key above>"
echo "  3. Here: sudo bash add-pc.sh <the PC's key it prints>"
echo "  4. Here: put the screen key and the app key in /etc/caddy/salma-tv.env (SALMA_TV_KEY=... and SALMA_APP_KEY=...), then: sudo systemctl restart caddy"
echo "  5. Here: sudo -u salma-gw SALMA_GW_DIR=/var/lib/salma-gateway node --experimental-strip-types /opt/salma/gateway/cli.ts init"
