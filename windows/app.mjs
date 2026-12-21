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
    status: st.status || (child ? 'starting' : 'stopped'),
    pairingCode: st.pairingCode || null,
    hasQr: st.status === 'qr_ready' && fs.existsSync(path.join(CH, 'qr.png')),
    tvUrl,
    tvShort,
    tvPin,
    folder: CH,
  }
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
  const site = req.headers['sec-fetch-site']
  if (site && site !== 'same-origin' && site !== 'none') return send(res, 403, 'text/plain', 'forbidden')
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
  if (req.method === 'POST' && u.pathname === '/api/restart') {
    await stopDaemon(); startDaemon()
    return send(res, 200, 'application/json', JSON.stringify(state()))
  }
  if (req.method === 'POST' && u.pathname === '/api/folder') {
    const opener = process.platform === 'win32' ? 'explorer' : process.platform === 'darwin' ? 'open' : 'xdg-open'
    spawn(opener, [CH], { detached: true, stdio: 'ignore' }).unref()
    return send(res, 200, 'application/json', '{}')
  }
  send(res, 404, 'text/plain', 'not found')
})

function openBrowser() {
  if (args.includes('--no-browser')) return
  const [cmd, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', URL_]]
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
    console.log('Keep this window open while the assistant runs. Close it to stop.')
    if (configured()) { applyDefaults(); startDaemon() }
    openBrowser()
  })
  const quit = async () => { if (stopping) return; stopping = true; await stopDaemon(); process.exit(0) }
  process.on('SIGINT', quit)
  process.on('SIGTERM', quit)
  process.on('SIGHUP', quit)
}
