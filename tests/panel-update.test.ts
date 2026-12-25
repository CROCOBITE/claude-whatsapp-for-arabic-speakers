// CR-10 easy update and CR-11 phone QR (windows/app.mjs, windows/panel.html).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { updateHostOk, updateAvailable, sha256Hex, RELEASE_BASE, firewallFixScript, firewallAdvice, FIREWALL_RULE, edgePath } from '../windows/app.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const C1 = 'a'.repeat(40), C2 = 'b'.repeat(40), SHA = 'c'.repeat(64)

test('update: downloads come only from this repository on GitHub', () => {
  assert.ok(RELEASE_BASE.startsWith('https://github.com/CROCOBITE/claude-whatsapp-for-arabic-speakers/releases/download/windows-preview/') || process.env.SALMA_UPDATE_BASE)
  assert.equal(updateHostOk('https://github.com/x'), true)
  assert.equal(updateHostOk('https://objects.githubusercontent.com/x'), true)
  assert.equal(updateHostOk('https://release-assets.githubusercontent.com/x'), true)
  assert.equal(updateHostOk('http://github.com/x'), false, 'https only')
  assert.equal(updateHostOk('https://github.com.evil.example/x'), false)
  assert.equal(updateHostOk('https://evil.example/github.com'), false)
  assert.equal(updateHostOk('not a url'), false)
})

test('update: offered only for a different, well-formed release build', () => {
  const build = { version: '1.23.0', commit: C1 }
  assert.equal(updateAvailable(build, { commit: C2, sha256: SHA }), true)
  assert.equal(updateAvailable(build, { commit: C1, sha256: SHA }), false, 'same build')
  assert.equal(updateAvailable(null, { commit: C2, sha256: SHA }), false, 'a development copy is never updated')
  assert.equal(updateAvailable(build, null), false, 'no release yet')
  assert.equal(updateAvailable(build, { commit: C2 }), false, 'no checksum, no update')
  assert.equal(updateAvailable(build, { commit: 'zz', sha256: SHA }), false)
  assert.equal(updateAvailable(build, { commit: C2, sha256: 'short' }), false)
})

test('update: SHA-256 of the downloaded file', () => {
  assert.equal(sha256Hex(Buffer.from('abc')), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
})

test('installer: closes the running assistant and starts the new one after a panel update', () => {
  const iss = fs.readFileSync(path.join(ROOT, 'windows', 'installer.iss'), 'utf8')
  assert.match(iss, /^CloseApplications=yes$/m)
  assert.match(iss, /^CloseApplicationsFilter=\*\.exe,\*\.dll,\*\.node$/m)
  assert.match(iss, /Check: WizardSilent/)
  const wf = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'windows-installer.yml'), 'utf8')
  assert.match(wf, /build\.json/)
  assert.match(wf, /latest\.json/)
  assert.match(wf, /Get-FileHash \$exe -Algorithm SHA256/)
  assert.match(wf, /default: false/, 'nothing is published unless the owner asks')
})

test('panel page: QR, copy button, version and a two-step update', () => {
  const html = fs.readFileSync(path.join(ROOT, 'windows', 'panel.html'), 'utf8')
  assert.match(html, /<img class="tvqr" id="tvqr"/)
  assert.match(html, /\/tv-qr\.png/)
  assert.match(html, /id="copy"/)
  assert.match(html, /id="ver"/)
  assert.match(html, /id="upd1"[^>]*>حَدِّثِ الآنَ/)
  assert.match(html, /id="upd2"[^>]*>نَعَمْ، حَدِّثْ/)
})

test('panel server: QR made locally from the screen link; update check without a build', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'panel-'))
  const ch = path.join(dir, '.whatsapp')
  fs.mkdirSync(ch, { recursive: true })
  fs.writeFileSync(path.join(ch, 'tv-token'), 'd'.repeat(32))
  const port = 18000 + Math.floor(Math.random() * 1000)
  const p = spawn(process.execPath, [path.join(ROOT, 'windows', 'app.mjs'), '--no-browser', '--dir', dir], {
    env: { ...process.env, SALMA_PANEL_PORT: String(port), SALMA_UPDATE_BASE: 'http://127.0.0.1:1/' }, stdio: 'ignore',
  })
  try {
    const base = `http://127.0.0.1:${port}`
    let up = false
    for (let i = 0; i < 50 && !up; i++) { try { await fetch(base + '/api/state'); up = true } catch { await new Promise((r) => setTimeout(r, 100)) } }
    assert.ok(up, 'panel started')
    const qr = await fetch(base + '/tv-qr.png')
    assert.equal(qr.status, 200)
    assert.equal(qr.headers.get('content-type'), 'image/png')
    const png = Buffer.from(await qr.arrayBuffer())
    assert.equal(png.subarray(1, 4).toString('ascii'), 'PNG')
    const u = await (await fetch(base + '/api/update')).json()
    assert.equal(u.installed, null, 'no build.json in a development copy')
    assert.equal(u.available, false)
    const post = await fetch(base + '/api/update', { method: 'POST' })
    assert.equal(post.status, 403, 'needs the panel header')
  } finally { p.kill() }
})

test('firewall (device test item 6): one narrow rule, plain advice', () => {
  const f = firewallFixScript([80, 8787])
  assert.match(f, /-LocalPort 80,8787/); assert.match(f, /-RemoteAddress LocalSubnet/); assert.match(f, /-Profile Private,Domain/)
  assert.ok(!/Public|Any/.test(f), 'never the public profile')
  assert.match(f, new RegExp(`Remove-NetFirewallRule`), 'replaces its own rule, no duplicates')
  assert.equal(firewallFixScript([80, 99999, -1]).match(/-LocalPort (\S+)/)[1], '80')
  assert.equal(firewallAdvice(null).level, 'unknown')
  assert.equal(firewallAdvice({ profiles: [{ name: 'Home', category: 'Public' }], rule: false }).level, 'public')
  assert.match(firewallAdvice({ profiles: [{ name: 'Home', category: 'Public' }], rule: false }).text, /خَاصَّةً/)
  assert.equal(firewallAdvice({ profiles: [{ name: 'Home', category: 'Private' }], rule: false }).level, 'norule')
  assert.equal(firewallAdvice({ profiles: [{ name: 'Home', category: 'Private' }], rule: true }).level, 'ok')
  assert.ok(FIREWALL_RULE.length > 5)
})

test('panel Stop and Start (device test 24 Dec, item 3)', () => {
  const app = fs.readFileSync(path.join(ROOT, 'windows/app.mjs'), 'utf8')
  const html = fs.readFileSync(path.join(ROOT, 'windows/panel.html'), 'utf8')
  assert.match(app, /u\.pathname === '\/api\/stop'[\s\S]{0,80}await stopDaemon\(\)/)
  assert.match(app, /u\.pathname === '\/api\/start'/)
  assert.match(app, /status: child \?/, 'no child process means "stopped"')
  assert.match(html, /id="runstop"/); assert.match(html, /\/api\/stop/); assert.match(html, /confirm\(/)
})

test('1.24.2 panel fixes: firewall check split with a 40 s limit, box shown at once, navigation to / allowed', () => {
  const app = fs.readFileSync(path.join(ROOT, 'windows/app.mjs'), 'utf8')
  const html = fs.readFileSync(path.join(ROOT, 'windows/panel.html'), 'utf8')
  assert.match(app, /FIREWALL_TIMEOUT_MS = 40_000/)
  assert.match(app, /Promise\.all\(\[powershell\(\['-Command', FIREWALL_PROFILES\]/)
  assert.match(app, /sec-fetch-mode'\] === 'navigate'/)
  assert.match(app, /u\.pathname === '\/' && req\.headers\['sec-fetch-mode'\]/, 'only the home page is opened by navigation')
  assert.match(html, /async function fwCheck\(\)\{\$\("fw"\)\.hidden=false/)
  assert.match(html, /نَحْوَ ٦/)
})

test('CR-18 easy panel: four big tiles, one task per screen, size and read-aloud, quit, no black window', () => {
  const html = fs.readFileSync(path.join(ROOT, 'windows/panel.html'), 'utf8')
  const app = fs.readFileSync(path.join(ROOT, 'windows/app.mjs'), 'utf8')
  const iss = fs.readFileSync(path.join(ROOT, 'windows/installer.iss'), 'utf8')
  const vbs = fs.readFileSync(path.join(ROOT, 'windows/salma.vbs'), 'utf8')
  for (const v of ['tvp', 'phonep', 'arch', 'help']) assert.match(html, new RegExp(`class="tile" data-go="${v}"`))
  for (const v of ['home', 'tvp', 'phonep', 'arch', 'help', 'settings']) assert.match(html, new RegExp(`id="v-${v}"`))
  assert.match(html, /--fs:22px/); assert.match(html, /html\.fs-big\{/); assert.ok(!/html\.big\{/.test(html), 'size class must not collide with .big (ltr digits)'); assert.match(html, /id="size"/); assert.match(html, /speechSynthesis/); assert.match(html, /\/salma\/i/)
  assert.match(html, /id="quit"/); assert.match(app, /u\.pathname === '\/api\/quit'/)
  assert.ok(!html.includes('النَّافِذَةَ السَّوْدَاءَ مَفْتُوحَةً'), 'no more "keep the black window open"')
  const js = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'))
  assert.equal((html.match(/<script>/g) || []).length, 1, 'one script')
  assert.match(js.trim(), /^\(function\(\)\{[\s\S]*\}\)\(\);$/, 'everything inside one scope, so $ is defined everywhere')
  assert.doesNotThrow(() => new Function(js))
  assert.ok(!iss.includes('node\\node.exe"; Parameters'), 'no shortcut starts node.exe directly')
  assert.equal(iss.split('wscript.exe"; Parameters: """{app}\\app\\windows\\salma.vbs').length - 1, 5)
  assert.match(vbs, /sh\.Run .*, 0, False/, 'window style 0 = hidden')
  assert.equal(edgePath({ ProgramFiles: 'PF' } as any, (p: string) => p.startsWith('PF')), path.join('PF', 'Microsoft', 'Edge', 'Application', 'msedge.exe'))
  assert.equal(edgePath({} as any, () => false), null)
})

test('CR-19 panel: dark mode, remembered, following Windows the first time; settings read aloud', () => {
  const html = fs.readFileSync(path.join(ROOT, 'windows/panel.html'), 'utf8')
  assert.match(html, /html\[data-theme=dark\]\{--bg:#06080c/)
  assert.match(html, /id="theme"/); assert.match(html, /prefers-color-scheme: dark/); assert.match(html, /salma-theme/)
  assert.match(html, /⚙️ الإِعْدَادَاتُ<\/h2>\s*<div class="page" data-say>/)
})
