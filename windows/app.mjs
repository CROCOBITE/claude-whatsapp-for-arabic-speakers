#!/usr/bin/env node
// Salma Assistant control panel (Windows installer entry point; also runs on
// macOS and Linux). It starts a small page on 127.0.0.1, opens it in the
// browser, asks for the owner's number on first run, writes access.json and
// config.json, runs daemon.mjs, and shows the pairing code, the QR and the TV
// link. The number is stored only in the local agent folder.
//
//   node windows/app.mjs [--dir <agent-folder>] [--no-browser]

import http from 'http'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { spawn } from 'child_process'
import { fileURLToPath } from 'url'
import { createRequire } from 'module'
import crypto from 'crypto'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const args = process.argv.slice(2)
const dirAt = args.indexOf('--dir')
const base = process.env.LOCALAPPDATA || path.join(os.homedir(), '.local', 'share')
const AGENT = dirAt >= 0 && args[dirAt + 1] ? path.resolve(args[dirAt + 1]) : path.join(base, 'SalmaAssistant')
const CH = path.join(AGENT, '.whatsapp')
const PORT = Number(process.env.SALMA_PANEL_PORT) || 8790
const URL_ = `http://127.0.0.1:${PORT}/`

fs.mkdirSync(path.join(CH, 'logs'), { recursive: true })

const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return d } }
const writeJson = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n', { mode: 0o600 })
const accessFile = path.join(CH, 'access.json')
const configFile = path.join(CH, 'config.json')

/** "00201234567890", "+20 123…" → "201234567890"; null when not 8–15 digits. */
export function normalizePhone(raw) {
  let d = String(raw ?? '').replace(/[\s\-()+]/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  return /^[1-9]\d{7,14}$/.test(d) ? d : null
}

function configured() {
  const a = readJson(accessFile, null)
  return !!(a && a.dmPolicy === 'assistant' && Array.isArray(a.ownerJids) && a.ownerJids.length)
}

function setup(phone, name) {
  const jid = `${phone}@s.whatsapp.net`
  const c = readJson(configFile, {})
  const a = readJson(accessFile, {})
  const old = c.pairingPhone && c.pairingPhone !== phone ? `${c.pairingPhone}@s.whatsapp.net` : null
  if (old) {
    // A different number: forget the old owner and its linked session.
    fs.rmSync(path.join(CH, 'auth'), { recursive: true, force: true })
    a.ownerJids = []
    a.allowFrom = (a.allowFrom || []).filter((j) => j !== old)
  }
  a.dmPolicy = 'assistant'
  a.allowFrom = Array.from(new Set([...(a.allowFrom || []), jid]))
  a.ownerJids = Array.from(new Set([...(a.ownerJids || []), jid]))
  writeJson(accessFile, a)
  c.pairingPhone = phone
  if (name) c.ownerName = name
  c.tv = { port: 8787, timeZone: 'Africa/Cairo', ...(c.tv || {}) }
  c.voice = c.voice || { provider: 'edge', filter: 'broadcast' }
  c.voiceJalala = c.voiceJalala || 'mushaf'
  writeJson(configFile, c)
  applyDefaults()
}

// CR-05 (owner's choice, 21 Dec 2026): the brain also reads related messages
// from all chats. Set once; an existing historyScope is left as the owner set it.
function applyDefaults() {
  const c = readJson(configFile, null)
  if (!c || (c.brain && c.brain.historyScope)) return
  c.brain = { ...(c.brain || {}), historyScope: 'all' }
  writeJson(configFile, c)
}

// ---- daemon ----
let child = null
let stopping = false
const daemonLog = fs.createWriteStream(path.join(CH, 'logs', 'daemon.log'), { flags: 'a' })
function startDaemon() {
  if (child) return
  const ff = path.join(ROOT, 'ffmpeg', 'bin')
  const env = { ...process.env }
  if (fs.existsSync(ff)) env.PATH = ff + path.delimiter + (env.PATH || env.Path || '')
  child = spawn(process.execPath, [path.join(ROOT, 'daemon.mjs'), '--dir', AGENT], {
    cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
  })
  child.stdout.pipe(daemonLog, { end: false })
  child.stderr.pipe(daemonLog, { end: false })
  child.stderr.on('data', (b) => process.stdout.write(b))
  child.on('exit', () => { child = null })
}
function stopDaemon() {
  return new Promise((res) => {
    if (!child) return res()
    const c = child
    c.once('exit', () => res())
    // On Windows kill() ends only daemon.mjs; /T also ends the server under it.
    if (process.platform === 'win32') spawn('taskkill', ['/pid', String(c.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' })
    else c.kill()
    setTimeout(res, 8000).unref()
  })
}

function lanIp() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal) return i.address
  }
  return '127.0.0.1'
}

function state() {
  const st = readJson(path.join(CH, 'status.json'), {})
  const c = readJson(configFile, {})
  let tvUrl = null, tvShort = null, tvPin = null
  try {
    const k = fs.readFileSync(path.join(CH, 'tv-token'), 'utf8').trim()
    const port = (c.tv && c.tv.port) || 8787
    if (k) tvUrl = `http://${lanIp()}:${port}/tv/?k=${k}`
    const ports = readJson(path.join(CH, 'tv.json'), {}).ports || [port]
    tvShort = ports[0] === 80 ? `http://${lanIp()}` : `http://${lanIp()}:${ports[0]}`
    tvPin = fs.readFileSync(path.join(CH, 'tv-pin'), 'utf8').trim() || null
  } catch {}
  return {
    configured: configured(),
    running: !!child,
    status: child ? (st.status === 'stopped' ? 'starting' : st.status || 'starting') : 'stopped',
    pairingCode: st.pairingCode || null,
    hasQr: st.status === 'qr_ready' && fs.existsSync(path.join(CH, 'qr.png')),
    tvUrl,
    tvShort,
    tvPin,
    hasAppKey: fs.existsSync(path.join(CH, 'app-key')),
    hasArchivePin: fs.existsSync(path.join(CH, 'archive-pin')),
    folder: CH,
    // Minutes the PC clock is behind (+) or ahead (−); 0 when right or unknown (clock.ts).
    clockOffMin: child ? Math.round((Number(readJson(path.join(CH, 'clock.json'), {}).offsetMs) || 0) / 60_000) : 0,
  }
}

// ---- updates (CR-10): from this repository's windows-preview release only ----
// The build writes build.json next to the app; the release carries latest.json
// with the same commit and the installer's SHA-256. Nothing installs unless the
// owner presses the button, and the installer then shows its progress window.
// SALMA_UPDATE_BASE exists for tests; downloads must still come from GitHub (updateHostOk).
export const RELEASE_BASE = process.env.SALMA_UPDATE_BASE || 'https://github.com/CROCOBITE/claude-whatsapp-for-arabic-speakers/releases/download/windows-preview/'
const BUILD = readJson(path.join(ROOT, 'build.json'), null)
/** Only GitHub itself and its release download hosts. */
export function updateHostOk(u) {
  try {
    const x = new URL(u)
    return x.protocol === 'https:' && (x.hostname === 'github.com' || x.hostname === 'objects.githubusercontent.com' || x.hostname === 'release-assets.githubusercontent.com')
  } catch { return false }
}
/** True when the release holds a different, well-formed build than the one installed. */
export function updateAvailable(build, latest) {
  if (!build || !build.commit || !latest) return false
  if (!/^[0-9a-f]{40}$/.test(String(latest.commit || '')) || !/^[0-9a-f]{64}$/.test(String(latest.sha256 || ''))) return false
  return latest.commit !== build.commit
}
/** CR-20: the app link from the screen link: /tv/app/?k=… and the app key after "#". */
export function appLink(tvUrl, appKey) { return tvUrl.replace('/tv/?k=', '/tv/app/?k=') + '#a=' + appKey }
export const sha256Hex = (buf) => crypto.createHash('sha256').update(buf).digest('hex')

// Device test 22 Dec, item 6: the TV and the phone could not reach the PC
// until Windows' firewall allowed it. The panel checks, explains and, with
// the owner's click and Windows' own "Yes" prompt, adds ONE narrow rule:
// TCP 80 and 8787, from the home network (LocalSubnet) only, Private/Domain.
export const FIREWALL_RULE = 'Salma screen (home network)'
export function firewallFixScript(ports = [80, 8787]) {
  const p = ports.filter((n) => Number.isInteger(n) && n > 0 && n < 65536).join(',')
  return `Get-NetFirewallRule -DisplayName '${FIREWALL_RULE}' -ErrorAction SilentlyContinue | Remove-NetFirewallRule; ` +
    `New-NetFirewallRule -DisplayName '${FIREWALL_RULE}' -Direction Inbound -Protocol TCP -LocalPort ${p} -RemoteAddress LocalSubnet -Profile Private,Domain -Action Allow | Out-Null`
}
// 1.24.2 (report item 1): the combined query took over 10 s on the owner's
// PC. Two separate queries, run side by side, with a 40 s limit each.
export const FIREWALL_PROFILES = `@(Get-NetConnectionProfile | ForEach-Object { @{ name = $_.Name; category = [string]$_.NetworkCategory } }) | ConvertTo-Json -Compress -Depth 3`
export const FIREWALL_RULE_CHECK = `[bool](Get-NetFirewallRule -DisplayName '${FIREWALL_RULE}' -ErrorAction SilentlyContinue) | ConvertTo-Json -Compress`
export const FIREWALL_TIMEOUT_MS = 40_000
/** What the panel says, from the check's JSON. */
export function firewallAdvice(state) {
  if (!state || !Array.isArray(state.profiles)) return { level: 'unknown', text: 'تَعَذَّرَ فَحْصُ الشَّبَكَةِ.' }
  const pub = state.profiles.filter((x) => /public/i.test(x.category))
  if (pub.length) return { level: 'public', text: `شَبَكَتُكَ «${pub[0].name}» مَضْبُوطَةٌ «عَامَّةً»، فَيَمْنَعُ وِينْدُوز التِّلْفَازَ وَالهَاتِفَ. اجْعَلْهَا «خَاصَّةً»: الإِعْدَادَاتُ ← الشَّبَكَةُ وَالإِنْتَرْنِتُ ← Wi-Fi أَوْ Ethernet ← اسْمُ الشَّبَكَةِ ← نَوْعُ الشَّبَكَةِ: خَاصَّةٌ.`, rule: !!state.rule }
  if (!state.rule) return { level: 'norule', text: 'الشَّبَكَةُ خَاصَّةٌ، لَكِنْ لَا قَاعِدَةَ تَسْمَحُ لِلتِّلْفَازِ وَالهَاتِفِ. اضْغَطِ الزِّرَّ، ثُمَّ «نَعَمْ» فِي نَافِذَةِ وِينْدُوز.', rule: false }
  return { level: 'ok', text: 'الشَّبَكَةُ خَاصَّةٌ، وَالجِدَارُ يَسْمَحُ لِلتِّلْفَازِ وَالهَاتِفِ فِي البَيْتِ ✓', rule: true }
}
function powershell(args, timeoutMs = 10_000) {
  return new Promise((ok) => {
    const c = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', ...args], { windowsHide: true })
    let out = ''
    c.stdout.on('data', (d) => (out += d)); c.on('error', () => ok(null)); c.on('close', () => ok(out))
    setTimeout(() => { try { c.kill() } catch {} ; ok(null) }, timeoutMs).unref()
  })
}
async function getFromRelease(name, max) {
  const r = await fetch(RELEASE_BASE + name, { redirect: 'follow', signal: AbortSignal.timeout(120000) })
  if (!updateHostOk(r.url)) throw new Error('unexpected host')
  if (!r.ok) throw new Error('HTTP ' + r.status)
  const buf = Buffer.from(await r.arrayBuffer())
  if (buf.length > max) throw new Error('too large')
  return buf
}
let latestCache = null, latestAt = 0, updating = false
async function checkUpdate(force) {
  if (force || !latestCache || Date.now() - latestAt > 10 * 60_000) {
    try { latestCache = JSON.parse((await getFromRelease('latest.json', 65536)).toString('utf8')) } catch { latestCache = null }
    latestAt = Date.now()
  }
  return {
    installed: BUILD ? { version: BUILD.version || '', commit: String(BUILD.commit || '').slice(0, 7), built: BUILD.built || '' } : null,
    latest: latestCache ? { version: latestCache.version || '', commit: String(latestCache.commit || '').slice(0, 7), built: latestCache.built || '' } : null,
    available: updateAvailable(BUILD, latestCache),
    updating,
    windows: process.platform === 'win32',
  }
}
async function installUpdate() {
  const info = await checkUpdate(true)
  if (!info.available) throw new Error('no update')
  if (process.platform !== 'win32') throw new Error('windows only')
  const exe = await getFromRelease('Salma-Assistant-Setup.exe', 400 * 1024 * 1024)
  if (sha256Hex(exe) !== latestCache.sha256) throw new Error('checksum')
  const file = path.join(os.tmpdir(), `Salma-Assistant-Setup-${latestCache.commit.slice(0, 7)}.exe`)
  fs.writeFileSync(file, exe)
  return file
}

// ---- web panel ----
const page = fs.readFileSync(path.join(HERE, 'panel.html'), 'utf8')
const archivePage = fs.readFileSync(path.join(HERE, 'archive.html'), 'utf8')

// ---- archive (CR-04): read-only view of messages.db, served to this PC only ----
const require_ = createRequire(path.join(ROOT, 'package.json'))
function openDb() {
  const f = path.join(CH, 'messages.db')
  if (!fs.existsSync(f)) return null
  const Database = require_('better-sqlite3')
  return new Database(f, { readonly: true, fileMustExist: true })
}
const ms = (t) => (t < 1e12 ? t * 1000 : t)
export function archiveChats(db) {
  const hasNames = !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='chat_names'").get()
  const rows = db.prepare(`SELECT chat_id, COUNT(*) n, MAX(ts) last,
      (SELECT push_name FROM messages p WHERE p.chat_id = m.chat_id AND p.direction='in' AND p.push_name IS NOT NULL ORDER BY ts DESC LIMIT 1) pn
      ${hasNames ? ', (SELECT name FROM chat_names c WHERE c.chat_id = m.chat_id) cn' : ''}
    FROM messages m GROUP BY chat_id ORDER BY last DESC`).all()
  return rows.map((r) => {
    const group = r.chat_id.endsWith('@g.us')
    return { id: r.chat_id, kind: group ? 'group' : 'dm', name: r.cn || (group ? null : r.pn) || r.chat_id.split('@')[0], count: r.n, last: ms(r.last) }
  })
}
// Same rules as arabic-normalize.ts (the text_norm column), so «الاجتماع»
// finds «الاجْتِمَاعُ» and «مدرسه» finds «المدرسة».
export function normalizeArabicQuery(text) {
  return String(text)
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[\u0621-\u064A\u0660-\u0669\u0671-\u06D3]+/g, (w) => {
      for (const p of ['وال', 'فال', 'بال', 'كال', 'لل', 'ال']) if (w.startsWith(p) && w.length - p.length >= 2) return w.slice(p.length)
      return w
    })
}
export function archiveMessages(db, { chat, q, before, limit = 200 }) {
  const hasNorm = !!db.prepare("SELECT 1 FROM pragma_table_info('messages') WHERE name='text_norm'").get()
  const where = [], args = []
  if (chat) { where.push('chat_id = ?'); args.push(chat) }
  if (q) {
    const like = '%' + String(q).replace(/[\\%_]/g, (c) => '\\' + c) + '%'
    where.push(hasNorm ? "(text LIKE ? ESCAPE '\\' OR text_norm LIKE ? ESCAPE '\\')" : "text LIKE ? ESCAPE '\\'")
    args.push(like); if (hasNorm) args.push('%' + normalizeArabicQuery(q).replace(/[\\%_]/g, (c) => '\\' + c) + '%')
  }
  if (before) { where.push('ts < ?'); args.push(Number(before)) }
  const sql = `SELECT chat_id, ts, direction, push_name, text FROM messages ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ts DESC LIMIT ?`
  const rows = db.prepare(sql).all(...args, Math.max(1, Math.min(Number(limit) || 200, 1000000)))
  return rows.map((r) => ({ chat: r.chat_id, ts: ms(r.ts), raw: r.ts, dir: r.direction, who: r.push_name || '', text: r.text || '' }))
}
const escHtml = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
export function exportHtml(chatName, rows) {
  const items = rows.slice().reverse().map((m) => `<div class="m ${m.dir}"><small>${escHtml(new Date(m.ts).toLocaleString())}${m.dir === 'in' && m.who ? ' · ' + escHtml(m.who) : ''}</small><p>${escHtml(m.text)}</p></div>`).join('\n')
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escHtml(chatName)}</title>
<style>body{margin:0;background:#06080c;color:#f1f5f9;font:16px/1.8 "Noto Naskh Arabic",Tahoma,serif}main{max-width:820px;margin:0 auto;padding:24px 16px}h1{color:#d4af37;font-size:28px}.m{margin:8px 0;padding:10px 14px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(212,175,55,.2);max-width:85%}.m.out{margin-inline-start:auto;background:rgba(212,175,55,.12)}.m p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}small{color:#94a3b8}</style></head>
<body><main><h1>${escHtml(chatName)}</h1><p><small>${rows.length} · ${escHtml(new Date().toLocaleString())}</small></p>
${items}</main></body></html>`
}
function send(res, code, type, body) {
  res.writeHead(code, {
    'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self'",
  })
  res.end(body)
}
function body(req) {
  return new Promise((ok) => {
    let s = ''
    req.on('data', (d) => { s += d; if (s.length > 4096) req.destroy() })
    req.on('end', () => { try { ok(JSON.parse(s || '{}')) } catch { ok({}) } })
  })
}

const server = http.createServer(async (req, res) => {
  // Only this machine's browser: block DNS rebinding and cross-site posts.
  if (req.headers.host !== `127.0.0.1:${PORT}`) return send(res, 403, 'text/plain', 'forbidden')
  const u = new URL(req.url, URL_)
  if (req.method === 'POST' && req.headers['x-salma'] !== '1') return send(res, 403, 'text/plain', 'forbidden')
  // A web page in another tab must not read the archive: browsers mark such
  // requests Sec-Fetch-Site: cross-site (or same-site); this panel's own
  // pages send same-origin, and a typed address sends none.
  // 1.24.2 (report item 3): opening the panel from a link is a top-level
  // navigation to "/" and is allowed; data and the archive stay same-origin.
  const site = req.headers['sec-fetch-site']
  const navigateHome = req.method === 'GET' && u.pathname === '/' && req.headers['sec-fetch-mode'] === 'navigate'
  if (site && site !== 'same-origin' && site !== 'none' && !navigateHome) return send(res, 403, 'text/plain', 'forbidden')
  if (req.method === 'GET' && u.pathname === '/') return send(res, 200, 'text/html; charset=utf-8', page)
  if (req.method === 'GET' && u.pathname === '/api/state') return send(res, 200, 'application/json', JSON.stringify(state()))
  if (req.method === 'GET' && u.pathname === '/archive') return send(res, 200, 'text/html; charset=utf-8', archivePage)
  if (req.method === 'GET' && (u.pathname === '/api/chats' || u.pathname === '/api/messages' || u.pathname === '/api/export')) {
    let db
    try {
      db = openDb()
      if (!db) return send(res, 200, 'application/json', '[]')
      if (u.pathname === '/api/chats') return send(res, 200, 'application/json', JSON.stringify(archiveChats(db)))
      const chat = u.searchParams.get('chat') || ''
      if (u.pathname === '/api/messages') {
        return send(res, 200, 'application/json', JSON.stringify(archiveMessages(db, { chat, q: u.searchParams.get('q') || '', before: u.searchParams.get('before') || '', limit: 300 })))
      }
      const name = (archiveChats(db).find((c) => c.id === chat) || {}).name || chat || 'WhatsApp'
      const rows = archiveMessages(db, { chat, limit: 1000000 })
      const file = String(name).replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 60) || 'chat'
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Disposition': `attachment; filename="chat.html"; filename*=UTF-8''${encodeURIComponent(file)}.html` })
      return res.end(exportHtml(name, rows))
    } catch (e) {
      return send(res, 500, 'application/json', JSON.stringify({ error: String(e.message || e) }))
    } finally { try { db?.close() } catch {} }
  }
  if (req.method === 'POST' && u.pathname === '/api/archive-pin') {
    // CR-14: shown only when asked (POST from this PC's own page), for 30 seconds.
    let pin = null
    try { pin = fs.readFileSync(path.join(CH, 'archive-pin'), 'utf8').trim() } catch {}
    return send(res, 200, 'application/json', JSON.stringify({ pin: /^\d{6}$/.test(pin || '') ? pin : null }))
  }
  if (u.pathname === '/api/firewall' && req.method === 'GET') {
    if (process.platform !== 'win32') return send(res, 200, 'application/json', JSON.stringify({ supported: false }))
    const [po, ro] = await Promise.all([powershell(['-Command', FIREWALL_PROFILES], FIREWALL_TIMEOUT_MS), powershell(['-Command', FIREWALL_RULE_CHECK], FIREWALL_TIMEOUT_MS)])
    let state = null
    try {
      let profiles = JSON.parse(String(po || '').trim())
      if (profiles && !Array.isArray(profiles)) profiles = [profiles]
      state = { profiles, rule: String(ro || '').trim() === 'true' }
    } catch {}
    return send(res, 200, 'application/json', JSON.stringify({ supported: true, ...firewallAdvice(state) }))
  }
  if (u.pathname === '/api/firewall' && req.method === 'POST') {
    if (process.platform !== 'win32') return send(res, 200, 'application/json', JSON.stringify({ started: false }))
    // Windows shows its own "Yes/No" prompt; nothing changes without it.
    const enc = Buffer.from(firewallFixScript([80, Number(readJson(configFile, {}).tv?.port) || 8787]), 'utf16le').toString('base64')
    spawn('powershell.exe', ['-NoProfile', '-Command', `Start-Process powershell -Verb RunAs -WindowStyle Hidden -ArgumentList '-NoProfile','-EncodedCommand','${enc}'`], { windowsHide: true, detached: true, stdio: 'ignore' }).unref()
    return send(res, 200, 'application/json', JSON.stringify({ started: true }))
  }
  // CR-20: the swipe app. The app key rides after "#", which the phone keeps
  // and never sends to any server or log; the screen key is swapped for a cookie.
  if (req.method === 'GET' && u.pathname === '/app-qr.png') {
    const link = state().tvUrl
    let key = ''
    try { key = fs.readFileSync(path.join(CH, 'app-key'), 'utf8').trim() } catch {}
    if (!link || key.length < 20) return send(res, 404, 'text/plain', 'no app')
    try {
      const png = await require_('qrcode').toBuffer(appLink(link, key), { margin: 2, width: 320, errorCorrectionLevel: 'M' })
      return send(res, 200, 'image/png', png)
    } catch { return send(res, 500, 'text/plain', 'qr failed') }
  }
  if (req.method === 'GET' && u.pathname === '/tv-qr.png') {
    // CR-11: the screen link as a QR for the phone camera, made on this PC.
    const link = state().tvUrl
    if (!link) return send(res, 404, 'text/plain', 'no screen')
    try {
      const png = await require_('qrcode').toBuffer(link, { margin: 2, width: 320, errorCorrectionLevel: 'M' })
      return send(res, 200, 'image/png', png)
    } catch { return send(res, 500, 'text/plain', 'qr failed') }
  }
  if (req.method === 'GET' && u.pathname === '/api/update') {
    return send(res, 200, 'application/json', JSON.stringify(await checkUpdate(u.searchParams.get('force') === '1')))
  }
  if (req.method === 'POST' && u.pathname === '/api/update') {
    if (updating) return send(res, 409, 'application/json', JSON.stringify({ error: 'busy' }))
    updating = true
    try {
      const file = await installUpdate()
      send(res, 200, 'application/json', JSON.stringify({ ok: true }))
      // /SILENT shows the progress window without questions; the installer
      // closes this panel's files and starts the new version when done.
      spawn(file, ['/SILENT', '/SP-', '/NOCANCEL', '/CLOSEAPPLICATIONS', '/NORESTART'], { detached: true, stdio: 'ignore' }).unref()
      setTimeout(async () => { stopping = true; await stopDaemon(); process.exit(0) }, 1500)
    } catch (e) {
      updating = false
      return send(res, 500, 'application/json', JSON.stringify({ error: String(e.message || e) }))
    }
    return
  }
  if (req.method === 'GET' && u.pathname === '/qr.png') {
    try { return send(res, 200, 'image/png', fs.readFileSync(path.join(CH, 'qr.png'))) } catch { return send(res, 404, 'text/plain', 'no qr') }
  }
  if (req.method === 'POST' && u.pathname === '/api/setup') {
    const b = await body(req)
    const phone = normalizePhone(b.phone)
    if (!phone) return send(res, 400, 'application/json', JSON.stringify({ error: 'phone' }))
    const name = typeof b.name === 'string' ? b.name.trim().slice(0, 60) : ''
    await stopDaemon()
    setup(phone, name)
    startDaemon()
    return send(res, 200, 'application/json', JSON.stringify(state()))
  }
  // Device test 24 Dec, item 3: a real Stop (the panel stays open) and Start.
  if (req.method === 'POST' && u.pathname === '/api/stop') {
    await stopDaemon()
    writeJson(path.join(CH, 'status.json'), { ...readJson(path.join(CH, 'status.json'), {}), status: 'stopped' })
    return send(res, 200, 'application/json', JSON.stringify(state()))
  }
  if (req.method === 'POST' && u.pathname === '/api/start') {
    if (configured()) startDaemon()
    return send(res, 200, 'application/json', JSON.stringify(state()))
  }
  // CR-18: with no black window any more, the panel itself closes Salma.
  if (req.method === 'POST' && u.pathname === '/api/quit') {
    send(res, 200, 'application/json', '{}')
    setTimeout(async () => { if (stopping) return; stopping = true; await stopDaemon(); process.exit(0) }, 300)
    return
  }
  if (req.method === 'POST' && u.pathname === '/api/restart') {
    await stopDaemon(); startDaemon()
    return send(res, 200, 'application/json', JSON.stringify(state()))
  }
  if (req.method === 'POST' && u.pathname === '/api/clock-settings') {
    // Opens Windows' own Date & time page; Salma never changes the PC clock.
    if (process.platform === 'win32') spawn('explorer', ['ms-settings:dateandtime'], { detached: true, stdio: 'ignore' }).unref()
    return send(res, 200, 'application/json', '{}')
  }
  if (req.method === 'POST' && u.pathname === '/api/folder') {
    const opener = process.platform === 'win32' ? 'explorer' : process.platform === 'darwin' ? 'open' : 'xdg-open'
    spawn(opener, [CH], { detached: true, stdio: 'ignore' }).unref()
    return send(res, 200, 'application/json', '{}')
  }
  send(res, 404, 'text/plain', 'not found')
})

/** CR-18: on Windows the panel opens as its own app window (Edge app mode), not a browser tab. */
export function edgePath(env = process.env, exists = fs.existsSync) {
  const roots = [env['ProgramFiles(x86)'], env.ProgramFiles, env.LOCALAPPDATA].filter(Boolean)
  for (const r of roots) { const p = path.join(r, 'Microsoft', 'Edge', 'Application', 'msedge.exe'); if (exists(p)) return p }
  return null
}
function openBrowser() {
  if (args.includes('--no-browser')) return
  let cmd, a
  const edge = process.platform === 'win32' ? edgePath() : null
  if (edge) [cmd, a] = [edge, [`--app=${URL_}`, '--window-size=1120,860']]
  else [cmd, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', URL_]]
    : process.platform === 'darwin' ? ['open', [URL_]] : ['xdg-open', [URL_]]
  try { spawn(cmd, a, { detached: true, stdio: 'ignore', windowsHide: true }).unref() } catch {}
}

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') { // already running: just show it
    console.log(`Salma Assistant is already running: ${URL_}`)
    openBrowser(); process.exit(0)
  }
  throw e
})

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`Salma Assistant control panel: ${URL_}`)
    console.log(`Data folder: ${CH}`)
    console.log('Close Salma from the panel: Settings, then "close Salma completely".')
    if (configured()) { applyDefaults(); startDaemon() }
    openBrowser()
  })
  const quit = async () => { if (stopping) return; stopping = true; await stopDaemon(); process.exit(0) }
  process.on('SIGINT', quit)
  process.on('SIGTERM', quit)
  process.on('SIGHUP', quit)
}
