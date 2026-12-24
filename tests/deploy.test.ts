// B5 WBS 5.2/5.3/5.5: the deploy files keep their safety rules.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
const read = (f: string) => fs.readFileSync(new URL(`../deploy/${f}`, import.meta.url), 'utf8')

test('setup.sh: never locks the owner out, firewall is narrow, bash syntax ok', () => {
  const s = read('vps/setup.sh')
  assert.match(s, /if \[ -s "\$KEYS" \]; then[\s\S]*PasswordAuthentication no/, 'passwords off only when a key exists')
  assert.match(s, /PermitRootLogin no/)
  assert.match(s, /ufw default deny incoming/)
  const allowed = [...s.matchAll(/^ufw (?:allow|limit) (\S+)/gm)].map((m) => m[1])
  assert.deepEqual(allowed, ['22/tcp', '80/tcp', '443/tcp', '"$WG_PORT"/udp'])
  assert.match(s, /unattended-upgrades/); assert.match(s, /fail2ban/)
  assert.ok(!/ip_forward|MASQUERADE/.test(s), 'no forwarding: the tunnel reaches the PC only')
  execFileSync('bash', ['-n', new URL('../deploy/vps/setup.sh', import.meta.url).pathname])
  execFileSync('bash', ['-n', new URL('../deploy/vps/add-pc.sh', import.meta.url).pathname])
  execFileSync('bash', ['-n', new URL('../deploy/vps/check.sh', import.meta.url).pathname])
  assert.ok(!/(^|\s)(ufw (allow|deny)|systemctl (restart|stop)|rm )/m.test(read('vps/check.sh')), 'the check changes nothing')
})

test('Caddyfile: gate first, screen key added, browser cookie and extension key removed', () => {
  const c = read('vps/Caddyfile')
  assert.match(c, /forward_auth 127\.0\.0\.1:9080 \{\s*uri \/auth\/check/)
  assert.match(c, /reverse_proxy 10\.66\.0\.2:8787/)
  assert.match(c, /header_up X-Salma-Tv-Key \{env\.SALMA_TV_KEY\}/)
  assert.match(c, /header_up -Authorization/); assert.match(c, /header_up -Cookie/)
  assert.match(c, /Strict-Transport-Security/)
  assert.match(c, /offline\.html/)
})

test('gateway service runs locked down, on its own folder only', () => {
  const u = read('vps/salma-gateway.service')
  for (const k of ['User=salma-gw', 'NoNewPrivileges=true', 'ProtectSystem=strict', 'ProtectHome=true', 'ReadWritePaths=/var/lib/salma-gateway', 'CapabilityBoundingSet=']) assert.ok(u.includes(k), k)
})

test('PC tunnel: only the VPS through the tunnel, screen port open to 10.66.0.1 only', () => {
  const p = read('pc/salma-tunnel.ps1')
  assert.match(p, /AllowedIPs = 10\.66\.0\.1\/32/, 'the rest of the PC internet is untouched')
  assert.match(p, /PersistentKeepalive = 25/)
  assert.match(p, /-RemoteAddress 10\.66\.0\.1/)
  assert.match(p, /icacls \$dir \/inheritance:r/, 'the private key folder is admin-only')
  assert.ok(!/Invoke-WebRequest|iwr |curl /.test(p), 'downloads nothing')
})
