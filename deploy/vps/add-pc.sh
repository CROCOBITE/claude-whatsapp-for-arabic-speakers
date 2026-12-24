#!/usr/bin/env bash
# Add the home PC to the tunnel (10.66.0.2). Run again with a new key to replace it.
#   sudo bash add-pc.sh <PC public key>
set -euo pipefail
KEY="${1:?usage: add-pc.sh <PC public key>}"
[[ "$KEY" =~ ^[A-Za-z0-9+/]{42}[AEIMQUYcgkosw480]=$ ]] || { echo "that is not a WireGuard public key"; exit 1; }
[ "$(id -u)" -eq 0 ] || { echo "run with sudo"; exit 1; }
CONF=/etc/wireguard/wg0.conf
# The PC peer is always last: drop an earlier one, then add this one.
sed '/^# salma-pc/,$d' "$CONF" > "$CONF.new"
cat >> "$CONF.new" <<CONF

# salma-pc
[Peer]
PublicKey = $KEY
AllowedIPs = 10.66.0.2/32
CONF
install -m 600 "$CONF.new" "$CONF"; rm -f "$CONF.new"
systemctl restart wg-quick@wg0
echo "PC added. When the PC is on, 'sudo wg show' shows a recent handshake, and:"
echo "  curl -s -o /dev/null -w '%{http_code}\n' http://10.66.0.2:8787/tv/   (403 = reached the PC; it wants the screen key)"
