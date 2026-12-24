#!/usr/bin/env bash
# Gate G1 quick checks (WBS 5.6), run on the VPS after setup.sh and add-pc.sh.
#   sudo bash check.sh [extension-key]
# Prints PASS/FAIL per line; exits 1 if anything failed. Changes nothing.
set -uo pipefail
DOMAIN="${SALMA_DOMAIN:-whatsupsalma.crocobite.com}"
KEY="${1:-}"
U="https://$DOMAIN"
fails=0
ok()  { printf 'PASS  %s\n' "$*"; }
bad() { printf 'FAIL  %s\n' "$*"; fails=$((fails+1)); }
code() { curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$@"; }

# Listening ports: only SSH, HTTP(S) on Caddy, WireGuard, and the gate on loopback.
open=$(ss -H -tuln | awk '{print $1" "$5}' | grep -vE ' (127\.0\.0\.1|\[::1\]):' | awk '{n=split($2,a,":"); print $1"/"a[n]}' | sort -u | tr '\n' ' ')
extra=$(echo "$open" | tr ' ' '\n' | grep -vE '^(tcp/22|tcp/80|tcp/443|udp/51820|udp/443|)$' | tr '\n' ' ')
[ -z "$extra" ] && ok "only 22, 80, 443, 51820 listen outside ($open)" || bad "unexpected listeners: $extra"
ufw status | grep -q "Status: active" && ok "firewall active" || bad "firewall not active"
grep -qs '^PasswordAuthentication no' /etc/ssh/sshd_config.d/10-salma.conf && ok "SSH keys only" || bad "SSH passwords still allowed (add your key, run setup.sh again)"
sysctl -n net.ipv4.ip_forward | grep -q '^0$' && ok "no IP forwarding" || bad "IP forwarding is on"

# HTTPS and headers
hdr=$(curl -sI --max-time 10 "$U/login")
echo "$hdr" | head -1 | grep -q ' 200' && ok "HTTPS works, valid certificate" || bad "HTTPS /login did not answer 200"
echo "$hdr" | grep -qi '^strict-transport-security:.*max-age=31536000' && ok "HSTS on" || bad "HSTS missing"
[ "$(code "http://$DOMAIN/login")" = "308" ] && ok "http redirects to https" || bad "http does not redirect to https"

# Nothing of the PC without signing in
[ "$(code -H 'Accept: text/html' "$U/tv/")" = "302" ] && ok "screen without sign-in -> /login" || bad "screen reachable without sign-in"
[ "$(code "$U/tv/state")" = "401" ] && ok "screen data without sign-in -> 401" || bad "screen data reachable without sign-in"
[ "$(code "$U/tv/archive/open?p=000000")" = "401" ] && ok "archive without sign-in -> 401" || bad "archive reachable without sign-in"

# The tunnel and the PC
wg show wg0 latest-handshakes 2>/dev/null | awk -v now="$(date +%s)" '{ if ($2 > 0 && now - $2 < 180) f=1 } END { exit !f }' && ok "tunnel handshake in the last 3 minutes" || bad "no recent tunnel handshake (PC off or tunnel not set)"
pc=$(code --max-time 5 http://10.66.0.2:8787/tv/)
[ "$pc" = "403" ] && ok "PC reached through the tunnel (asks for the screen key)" || bad "PC not reached through the tunnel (got $pc)"
grep -qs '^SALMA_TV_KEY=.\{20,\}' /etc/caddy/salma-tv.env && ok "screen key set for Caddy" || bad "screen key missing in /etc/caddy/salma-tv.env"

# The Chrome extension's key, when given
if [ -n "$KEY" ]; then
  [ "$(code -H "Authorization: Bearer $KEY" "$U/tv/ext/tasks")" = "200" ] && ok "extension key reaches the tasks feed" || bad "extension key does not reach the feed"
  [ "$(code -H "Authorization: Bearer $KEY" "$U/tv/state")" = "401" ] && ok "extension key cannot read the screen" || bad "extension key reaches more than the feed"
fi

echo
[ "$fails" -eq 0 ] && echo "G1 quick checks: all passed. Still to do by hand: SSL Labs (A or A+), an outside port scan, 5 wrong sign-ins lock for 15 min, PC-off page." || echo "G1 quick checks: $fails failed."
[ "$fails" -eq 0 ]
