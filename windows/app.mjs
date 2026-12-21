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
  let tvUrl = null
  try {
    const k = fs.readFileSync(path.join(CH, 'tv-token'), 'utf8').trim()
    if (k) tvUrl = `http://${lanIp()}:${(c.tv && c.tv.port) || 8787}/tv/?k=${k}`
  } catch {}
  return {
    configured: configured(),
    running: !!child,
    status: st.status || (child ? 'starting' : 'stopped'),
    pairingCode: st.pairingCode || null,
    hasQr: st.status === 'qr_ready' && fs.existsSync(path.join(CH, 'qr.png')),
    tvUrl,
    folder: CH,
  }
}

// ---- web panel ----
const page = fs.readFileSync(path.join(HERE, 'panel.html'), 'utf8')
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
  if (req.method === 'GET' && u.pathname === '/') return send(res, 200, 'text/html; charset=utf-8', page)
  if (req.method === 'GET' && u.pathname === '/api/state') return send(res, 200, 'application/json', JSON.stringify(state()))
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
    if (configured()) startDaemon()
    openBrowser()
  })
  const quit = async () => { if (stopping) return; stopping = true; await stopDaemon(); process.exit(0) }
  process.on('SIGINT', quit)
  process.on('SIGTERM', quit)
  process.on('SIGHUP', quit)
}
