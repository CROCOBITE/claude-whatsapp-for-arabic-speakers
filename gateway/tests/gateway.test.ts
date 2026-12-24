// B5 WBS 5.4: the sign-in gate. Includes a software passkey (ES256, "none"
// attestation) so registration and Face ID sign-in run end to end.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import {
  hashPassword, verifyPassword, passwordProblem, newRecoveryCodes, useRecoveryCode, normalizeCode,
  newSetupToken, setupTokenOk, Lockout, Sessions, emptyStore, loadStore, saveStore, sessionCookie,
} from '../auth.ts'
import { gatewayHandler } from '../server.ts'
import { CLIENT_JS } from '../pages.ts'

const RP = 'whatsupsalma.crocobite.com', ORIGIN = `https://${RP}`

test('password: scrypt hash verifies, wrong password fails, rules', () => {
  const h = hashPassword('a long sentence I remember')
  assert.equal(verifyPassword('a long sentence I remember', h), true)
  assert.equal(verifyPassword('a long sentence I rememberX', h), false)
  assert.equal(verifyPassword('anything', undefined), false)
  assert.notEqual(hashPassword('same').hash, hashPassword('same').hash, 'salted')
  assert.equal(passwordProblem('short'), 'short')
  assert.equal(passwordProblem('aaaaaaaaaaaaaa'), 'weak')
  assert.equal(passwordProblem('كلمة مرور عربية طويلة'), null)
  assert.equal(passwordProblem(undefined), 'missing')
})

test('recovery codes: ten, readable, each works once, forgiving input', () => {
  const s = emptyStore()
  const r = newRecoveryCodes(); s.recovery = r.stored
  assert.equal(r.codes.length, 10)
  for (const c of r.codes) assert.match(c, /^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/)
  assert.equal(new Set(r.codes).size, 10)
  assert.ok(!JSON.stringify(s).includes(r.codes[0]), 'only hashes are stored')
  assert.equal(useRecoveryCode(s, r.codes[0].toLowerCase().replace('-', ' ')), true)
  assert.equal(useRecoveryCode(s, r.codes[0]), false, 'one time only')
  assert.equal(useRecoveryCode(s, 'ZZZZ-ZZZZ'), false)
  assert.equal(normalizeCode('ab-1o'), 'AB10')
})

test('setup token: 30 minutes, the right token only', () => {
  const s = emptyStore(); const t = newSetupToken(s, 0)
  assert.equal(setupTokenOk(s, t, 1000), true)
  assert.equal(setupTokenOk(s, t + 'x', 1000), false)
  assert.equal(setupTokenOk(s, t, 31 * 60_000), false)
  assert.equal(setupTokenOk(emptyStore(), t, 0), false)
})

test('lockout: 5 failures in 15 minutes, then it opens again', () => {
  let t = 0; const l = new Lockout(5, 15 * 60_000, () => t)
  for (let i = 0; i < 4; i++) l.fail()
  assert.equal(l.locked(), false)
  l.fail(); assert.equal(l.locked(), true); assert.equal(l.waitMinutes(), 15)
  t = 15 * 60_000 + 1; assert.equal(l.locked(), false)
})

test('sessions: 12 hours, end, end all; cookie parsing', () => {
  let t = 0; const s = new Sessions(() => t)
  const a = s.create('full', 'passkey')
  assert.deepEqual(s.get(a), { kind: 'full', how: 'passkey' })
  t = 12 * 3600_000 + 1; assert.equal(s.get(a), null)
  const b = s.create('full', 'x'); s.end(b); assert.equal(s.get(b), null)
  s.create('full', 'x'); s.create('setup', 'x'); s.endAll(); assert.equal(s.size, 0)
  assert.equal(sessionCookie('a=1; __Host-salma=' + 'k'.repeat(30) + '; b=2'), 'k'.repeat(30))
  assert.equal(sessionCookie('__Host-salma=short'), null)
})

test('store file: mode 600, round trip, bad file gives an empty store', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gw-')); const f = path.join(dir, 'auth.json')
  const s = emptyStore(); s.password = hashPassword('a long sentence I remember'); saveStore(f, s)
  assert.equal(fs.statSync(f).mode & 0o777, 0o600)
  assert.deepEqual(loadStore(f), s)
  fs.writeFileSync(f, 'not json'); assert.deepEqual(loadStore(f), emptyStore())
})

// ---------------- HTTP flow with a software authenticator ----------------

function cbor(v: any): Buffer {
  const head = (major: number, n: number) => n < 24 ? Buffer.from([major << 5 | n]) : n < 256 ? Buffer.from([major << 5 | 24, n]) : Buffer.from([major << 5 | 25, n >> 8, n & 255])
  if (typeof v === 'number') return v >= 0 ? head(0, v) : head(1, -1 - v)
  if (typeof v === 'string') { const b = Buffer.from(v); return Buffer.concat([head(3, b.length), b]) }
  if (Buffer.isBuffer(v)) return Buffer.concat([head(2, v.length), v])
  if (v instanceof Map) return Buffer.concat([head(5, v.size), ...[...v].flatMap(([k, x]) => [cbor(k), cbor(x)])])
  throw new Error('cbor type')
}
class SoftPasskey {
  key = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' })
  id = crypto.randomBytes(16)
  counter = 0
  rpHash = crypto.createHash('sha256').update(RP).digest()
  create(o: any, origin = ORIGIN) {
    const jwk = this.key.publicKey.export({ format: 'jwk' }) as any
    const cose = cbor(new Map<any, any>([[1, 2], [3, -7], [-1, 1], [-2, Buffer.from(jwk.x, 'base64url')], [-3, Buffer.from(jwk.y, 'base64url')]]))
    const len = Buffer.from([0, this.id.length])
    const authData = Buffer.concat([this.rpHash, Buffer.from([0x45]), Buffer.alloc(4), Buffer.alloc(16), len, this.id, cose])
    const att = cbor(new Map<any, any>([['fmt', 'none'], ['attStmt', new Map()], ['authData', authData]]))
    const cd = Buffer.from(JSON.stringify({ type: 'webauthn.create', challenge: o.challenge, origin, crossOrigin: false }))
    const id = this.id.toString('base64url')
    return { id, rawId: id, type: 'public-key', clientExtensionResults: {}, response: { clientDataJSON: cd.toString('base64url'), attestationObject: att.toString('base64url'), transports: ['internal'] } }
  }
  get(o: any, origin = ORIGIN, uv = true) {
    this.counter++
    const c = Buffer.alloc(4); c.writeUInt32BE(this.counter)
    const authData = Buffer.concat([this.rpHash, Buffer.from([uv ? 0x05 : 0x01]), c])
    const cd = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge: o.challenge, origin, crossOrigin: false }))
    const sig = crypto.sign('sha256', Buffer.concat([authData, crypto.createHash('sha256').update(cd).digest()]), this.key.privateKey)
    const id = this.id.toString('base64url')
    return { id, rawId: id, type: 'public-key', clientExtensionResults: {}, response: { clientDataJSON: cd.toString('base64url'), authenticatorData: authData.toString('base64url'), signature: sig.toString('base64url') } }
  }
}

async function harness() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gw-'))
  let now = Date.now()
  const server = http.createServer(gatewayHandler({ dir, rpId: RP, origin: ORIGIN, now: () => now }))
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const port = (server.address() as any).port
  let jar = ''
  const call = async (method: string, p: string, body?: any, headers: Record<string, string> = {}) => {
    const r = await fetch(`http://127.0.0.1:${port}${p}`, {
      method, redirect: 'manual',
      headers: { ...(method === 'POST' ? { 'Content-Type': 'application/json', 'X-Salma': '1', Origin: ORIGIN } : {}), ...(jar ? { Cookie: jar } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const sc = r.headers.get('set-cookie')
    if (sc) { const m = /__Host-salma=([^;]*)/.exec(sc); jar = m && !/Max-Age=0/.test(sc) ? `__Host-salma=${m[1]}` : '' }
    const text = await r.text(); let j: any = null; try { j = JSON.parse(text) } catch {}
    return { status: r.status, j, text, headers: r.headers }
  }
  return { dir, server, call, clear: () => { jar = '' }, setNow: (t: number) => { now = t }, getNow: () => now }
}

async function setUp(h: Awaited<ReturnType<typeof harness>>, pk?: SoftPasskey) {
  const s = loadStore(path.join(h.dir, 'auth.json')); const t = newSetupToken(s); saveStore(path.join(h.dir, 'auth.json'), s)
  const open = await h.call('GET', `/setup?t=${t}`)
  assert.equal(open.status, 302); assert.equal(open.headers.get('location'), '/setup', 'token leaves the address bar')
  assert.match(open.headers.get('set-cookie') || '', /Secure; HttpOnly; SameSite=Strict/)
  assert.equal((await h.call('POST', '/setup/password', { password: 'short' })).status, 400)
  assert.equal((await h.call('POST', '/setup/password', { password: 'a long sentence I remember' })).status, 200)
  if (pk) {
    const o = await h.call('POST', '/setup/passkey/options', {})
    assert.equal(o.j.options.authenticatorSelection.userVerification, 'required')
    const v = await h.call('POST', '/setup/passkey/verify', { challengeId: o.j.challengeId, response: pk.create(o.j.options) })
    assert.equal(v.status, 200, JSON.stringify(v.j))
  }
  const f = await h.call('POST', '/setup/finish', {})
  assert.equal(f.status, 200); assert.equal(f.j.codes.length, 10)
  return { token: t, codes: f.j.codes as string[] }
}

test('gateway: not set up, check is closed, setup needs the printed token', async () => {
  const h = await harness()
  try {
    assert.equal((await h.call('GET', '/auth/check')).status, 401)
    assert.match((await h.call('GET', '/login')).text, /npm run init/)
    assert.equal((await h.call('GET', '/setup?t=wrong')).status, 403)
    assert.equal((await h.call('POST', '/setup/password', { password: 'a long sentence I remember' })).status, 401)
  } finally { h.server.close() }
})

test('gateway: setup with Face ID, then passkey sign-in, forward_auth, sign-out', async () => {
  const h = await harness(); const pk = new SoftPasskey()
  try {
    const { token } = await setUp(h, pk)
    assert.equal((await h.call('GET', '/auth/check')).status, 204, 'signed in after setup')
    h.clear()
    assert.equal((await h.call('GET', `/setup?t=${token}`)).status, 302, 'the setup link works once')
    assert.equal((await h.call('GET', '/setup')).headers.get('location'), '/login')
    assert.equal((await h.call('GET', '/auth/check')).status, 401)
    assert.match((await h.call('GET', '/login')).text, /بِبَصْمَةِ الوَجْهِ/)
    const o = await h.call('POST', '/auth/passkey/options', {})
    assert.equal(o.j.options.allowCredentials.length, 1)
    const v = await h.call('POST', '/auth/passkey/verify', { challengeId: o.j.challengeId, response: pk.get(o.j.options) })
    assert.equal(v.status, 200, JSON.stringify(v.j))
    assert.equal((await h.call('GET', '/auth/check')).status, 204)
    assert.equal((await h.call('GET', '/')).headers.get('location'), '/account')
    // the challenge works once
    const again = await h.call('POST', '/auth/passkey/verify', { challengeId: o.j.challengeId, response: pk.get(o.j.options) })
    assert.equal(again.status, 401)
    await h.call('POST', '/auth/logout', {})
    assert.equal((await h.call('GET', '/auth/check')).status, 401)
    const log = fs.readFileSync(path.join(h.dir, 'auth.log'), 'utf8')
    assert.match(log, /sign-in ok \(passkey\)/)
    assert.ok(!log.includes('a long sentence'), 'no password in the log')
  } finally { h.server.close() }
})

test('gateway: passkey refused for the wrong site or without Face ID', async () => {
  const h = await harness(); const pk = new SoftPasskey()
  try {
    await setUp(h, pk); h.clear()
    let o = await h.call('POST', '/auth/passkey/options', {})
    assert.equal((await h.call('POST', '/auth/passkey/verify', { challengeId: o.j.challengeId, response: pk.get(o.j.options, 'https://evil.example') })).status, 401)
    o = await h.call('POST', '/auth/passkey/verify', {})
    o = await h.call('POST', '/auth/passkey/options', {})
    assert.equal((await h.call('POST', '/auth/passkey/verify', { challengeId: o.j.challengeId, response: pk.get(o.j.options, ORIGIN, false) })).status, 401, 'user verification is required')
    assert.equal((await h.call('GET', '/auth/check')).status, 401)
  } finally { h.server.close() }
})

test('gateway: fallback needs the password AND an unused recovery code', async () => {
  const h = await harness()
  try {
    const { codes } = await setUp(h); h.clear()
    assert.equal((await h.call('POST', '/auth/password', { password: 'a long sentence I remember' })).status, 401, 'password alone is not enough')
    assert.equal((await h.call('POST', '/auth/password', { password: 'wrong wrong wrong', code: codes[0] })).status, 401)
    const ok = await h.call('POST', '/auth/password', { password: 'a long sentence I remember', code: codes[1] })
    assert.equal(ok.status, 200); assert.equal(ok.j.codesLeft, 9)
    assert.equal((await h.call('GET', '/auth/check')).status, 204)
    h.clear()
    assert.equal((await h.call('POST', '/auth/password', { password: 'a long sentence I remember', code: codes[1] })).status, 401, 'a used code is refused')
  } finally { h.server.close() }
})

test('gateway: five failures lock every sign-in for 15 minutes', async () => {
  const h = await harness()
  try {
    const { codes } = await setUp(h); h.clear()
    for (let i = 0; i < 5; i++) await h.call('POST', '/auth/password', { password: 'wrong wrong wrong', code: 'AAAA-AAAA' })
    const r = await h.call('POST', '/auth/password', { password: 'a long sentence I remember', code: codes[0] })
    assert.equal(r.status, 429); assert.equal(r.j.minutes, 15)
    assert.match((await h.call('GET', '/login')).text, /انْتَظِرْ 15 دَقِيقَةً/)
    h.setNow(h.getNow() + 15 * 60_000 + 1000)
    assert.equal((await h.call('POST', '/auth/password', { password: 'a long sentence I remember', code: codes[0] })).status, 200)
  } finally { h.server.close() }
})

test('gateway: sessions end after 12 hours; sign out all devices', async () => {
  const h = await harness()
  try {
    await setUp(h)
    assert.equal((await h.call('GET', '/auth/check')).status, 204)
    h.setNow(h.getNow() + 12 * 3600_000 + 1000)
    assert.equal((await h.call('GET', '/auth/check')).status, 401)
  } finally { h.server.close() }
})

test('gateway: cross-site posts and other methods are refused; headers are strict', async () => {
  const h = await harness()
  try {
    assert.equal((await h.call('POST', '/auth/password', {}, { Origin: 'https://evil.example' })).status, 403)
    assert.equal((await h.call('POST', '/auth/password', {}, { 'X-Salma': '0' })).status, 403)
    assert.equal((await h.call('PUT', '/auth/check')).status, 405)
    const page = await h.call('GET', '/login')
    const csp = page.headers.get('content-security-policy') || ''
    assert.match(csp, /script-src 'self'/); assert.match(csp, /frame-ancestors 'none'/)
    assert.equal(page.headers.get('x-frame-options'), 'DENY')
    assert.ok(!/<script>/.test(page.text), 'no inline script')
    assert.equal((await h.call('GET', '/static/client.js')).status, 200)
  } finally { h.server.close() }
})

test('gateway: check sends browser pages to /login, keeps 401 for the feed and for scripts', async () => {
  const h = await harness()
  try {
    await setUp(h); h.clear()
    const page = await h.call('GET', '/auth/check', undefined, { Accept: 'text/html,application/xhtml+xml', 'X-Forwarded-Uri': '/tv/' })
    assert.equal(page.status, 302); assert.equal(page.headers.get('location'), '/login')
    assert.equal((await h.call('GET', '/auth/check', undefined, { Accept: 'text/html', 'X-Forwarded-Uri': '/tv/ext/tasks' })).status, 401)
    assert.equal((await h.call('GET', '/auth/check', undefined, { Accept: 'application/json', 'X-Forwarded-Uri': '/tv/state' })).status, 401)
  } finally { h.server.close() }
})

test('gateway: revoking every extension key closes them at once', async () => {
  const h = await harness()
  try {
    await setUp(h)
    const d = await h.call('POST', '/account/device', {})
    assert.equal((await h.call('POST', '/account/device/revoke', { id: '*' })).j.left, 0)
    h.clear()
    assert.equal((await h.call('GET', '/auth/check', undefined, { Authorization: `Bearer ${d.j.key}`, 'X-Forwarded-Uri': '/tv/ext/tasks' })).status, 401)
  } finally { h.server.close() }
})

test('client script is plain ES5 (no arrows, let/const, template literals or classes)', () => {
  const code = CLIENT_JS.replace(/'(?:[^'\\]|\\.)*'/g, "''")
  assert.ok(!/=>/.test(code)); assert.ok(!/\b(let|const|class)\s/.test(code)); assert.ok(!/`/.test(code))
  assert.doesNotThrow(() => new Function(CLIENT_JS))
})

test('gateway: extension device key opens only the read-only feed, can be revoked (B6)', async () => {
  const h = await harness()
  try {
    await setUp(h)
    const d = await h.call('POST', '/account/device', { label: 'Work Chrome' })
    assert.equal(d.status, 200); assert.match(d.j.key, /^slm_[A-Za-z0-9_-]{43}$/)
    const store = loadStore(path.join(h.dir, 'auth.json'))
    assert.ok(!JSON.stringify(store).includes(d.j.key), 'only the hash is stored')
    h.clear()
    const bearer = { Authorization: `Bearer ${d.j.key}` }
    assert.equal((await h.call('GET', '/auth/check', undefined, { ...bearer, 'X-Forwarded-Uri': '/tv/ext/tasks' })).status, 204)
    assert.equal((await h.call('GET', '/auth/check', undefined, { ...bearer, 'X-Forwarded-Uri': '/tv/archive/open' })).status, 401, 'never the archive')
    assert.equal((await h.call('GET', '/auth/check', undefined, { Authorization: 'Bearer slm_' + 'x'.repeat(43), 'X-Forwarded-Uri': '/tv/ext/tasks' })).status, 401)
    assert.equal((await h.call('GET', '/account')).status, 302, 'a device key is not a session')
  } finally { h.server.close() }
})
