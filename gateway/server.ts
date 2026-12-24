// Sign-in gate for whatsupsalma.crocobite.com (B5, WBS 5.4).
//
// Runs on the VPS behind Caddy, on 127.0.0.1 only. Caddy terminates HTTPS and
// asks GET /auth/check (forward_auth) before passing any other path through
// the tunnel to the home PC (WBS 5.3 and 5.5). See gateway/README.md.
//
//   SALMA_GW_DIR=/var/lib/salma-gateway npm start

import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import {
  generateRegistrationOptions, verifyRegistrationResponse,
  generateAuthenticationOptions, verifyAuthenticationResponse,
} from '@simplewebauthn/server'
import {
  type AuthStore, loadStore, saveStore, isSetUp, hashPassword, verifyPassword, passwordProblem,
  newRecoveryCodes, useRecoveryCode, setupTokenOk, Lockout, Sessions, sessionCookie, newDeviceKey, deviceFor,
} from './auth.ts'
import { loginPage, setupPage, homePage, CLIENT_JS } from './pages.ts'

export type GatewayOptions = {
  dir: string                // where auth.json and auth.log live (mode 700)
  rpId: string               // whatsupsalma.crocobite.com
  origin: string             // https://whatsupsalma.crocobite.com
  now?: () => number
  log?: (line: string) => void
}

const HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
}

export function gatewayHandler(o: GatewayOptions): http.RequestListener {
  const now = o.now ?? Date.now
  const file = path.join(o.dir, 'auth.json')
  const logFile = path.join(o.dir, 'auth.log')
  const audit = (line: string) => {
    const l = `${new Date(now()).toISOString()} ${line}`
    try { fs.appendFileSync(logFile, l + '\n', { mode: 0o600 }) } catch {}
    o.log?.(l)
  }
  let store: AuthStore = loadStore(file)
  const save = () => saveStore(file, store)
  const sessions = new Sessions(now)
  const lock = new Lockout(5, 15 * 60_000, now)
  // WebAuthn challenges: one-time, 5 minutes, keyed by a random id.
  const challenges = new Map<string, { c: string; exp: number; purpose: 'reg' | 'auth' }>()
  const putChallenge = (c: string, purpose: 'reg' | 'auth') => {
    for (const [k, v] of challenges) if (v.exp < now()) challenges.delete(k)
    if (challenges.size > 50) challenges.clear()
    const id = crypto.randomBytes(16).toString('base64url')
    challenges.set(id, { c, exp: now() + 5 * 60_000, purpose }); return id
  }
  const takeChallenge = (id: unknown, purpose: 'reg' | 'auth') => {
    const v = typeof id === 'string' ? challenges.get(id) : undefined
    if (typeof id === 'string') challenges.delete(id)
    return v && v.purpose === purpose && v.exp >= now() ? v.c : null
  }

  const send = (res: http.ServerResponse, code: number, type: string, body: string, extra: Record<string, string> = {}) => {
    res.writeHead(code, { ...HEADERS, 'Content-Type': type, ...extra }); res.end(body)
  }
  const json = (res: http.ServerResponse, code: number, v: unknown, extra: Record<string, string> = {}) =>
    send(res, code, 'application/json; charset=utf-8', JSON.stringify(v), extra)
  const cookie = (t: string, maxAge: number) => `__Host-salma=${t}; Path=/; Max-Age=${maxAge}; Secure; HttpOnly; SameSite=Strict`
  const readBody = (req: http.IncomingMessage) => new Promise<any>((ok) => {
    let s = '', big = false
    req.on('data', (d) => { s += d; if (s.length > 65536) { big = true; req.destroy() } })
    req.on('end', () => { if (big) return ok(null); try { ok(JSON.parse(s || '{}')) } catch { ok(null) } })
    req.on('error', () => ok(null))
  })
  const full = (req: http.IncomingMessage) => { const s = sessions.get(sessionCookie(req.headers.cookie)); return s && s.kind === 'full' ? s : null }
  const setupSession = (req: http.IncomingMessage) => { const s = sessions.get(sessionCookie(req.headers.cookie)); return s && s.kind === 'setup' ? s : null }
  const startSession = (res: http.ServerResponse, how: string) => {
    const t = sessions.create('full', how)
    audit(`sign-in ok (${how})`)
    return cookie(t, 12 * 3600)
  }
  const regOptions = async () => generateRegistrationOptions({
    rpName: 'Salma', rpID: o.rpId, userName: 'owner', userDisplayName: 'Salma owner',
    userID: new TextEncoder().encode('salma-owner'), attestationType: 'none',
    excludeCredentials: store.passkeys.map((p) => ({ id: p.id, transports: p.transports as any })),
    authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
  })
  const regVerify = async (b: any) => {
    const expected = takeChallenge(b?.challengeId, 'reg')
    if (!expected) return false
    const v = await verifyRegistrationResponse({ response: b.response, expectedChallenge: expected, expectedOrigin: o.origin, expectedRPID: o.rpId, requireUserVerification: true })
    if (!v.verified || !v.registrationInfo) return false
    const c = v.registrationInfo.credential
    store.passkeys.push({ id: c.id, publicKey: Buffer.from(c.publicKey).toString('base64url'), counter: c.counter, transports: c.transports, created: now(), label: String(b.label || '').slice(0, 40) || undefined })
    save(); audit('passkey added'); return true
  }

  return async (req, res) => {
    const url = new URL(req.url ?? '/', o.origin)
    const p = url.pathname
    try {
      // Cross-site posts are refused: Origin must be ours, and the page sends X-Salma.
      if (req.method === 'POST') {
        if (req.headers.origin !== o.origin || req.headers['x-salma'] !== '1') return json(res, 403, { error: 'forbidden' })
      } else if (req.method !== 'GET' && req.method !== 'HEAD') {
        return send(res, 405, 'text/plain', 'method', { Allow: 'GET, POST' })
      }

      if (p === '/static/client.js') return send(res, 200, 'text/javascript; charset=utf-8', CLIENT_JS, { 'Cache-Control': 'max-age=3600' })

      // Caddy forward_auth: 204 with a valid session, 401 otherwise.
      if (p === '/auth/check') {
        if (full(req)) return send(res, 204, 'text/plain', '')
        // B6: the Chrome extension signs in with a device key, read-only feed only.
        const auth = req.headers.authorization
        if (auth) {
          if (lock.locked()) return send(res, 429, 'text/plain', '')
          const d = deviceFor(store, auth, now())
          const uri = String(req.headers['x-forwarded-uri'] ?? '')
          if (d && (uri === '' || uri.startsWith('/tv/ext/'))) {
            if (!d.lastUsed || now() - d.lastUsed > 3600_000) { d.lastUsed = now(); save() }
            return send(res, 204, 'text/plain', '')
          }
          lock.fail(); audit('device key refused')
        }
        // A page in a browser goes to the sign-in page (Caddy copies this
        // answer to the browser); the extension's feed keeps a plain 401.
        const fwd = String(req.headers['x-forwarded-uri'] ?? '')
        if (!auth && !fwd.startsWith('/tv/ext/') && /text\/html/.test(String(req.headers.accept ?? ''))) return send(res, 302, 'text/plain', '', { Location: '/login' })
        return send(res, 401, 'text/plain', '')
      }

      // ---- first setup, with the token printed by `npm run init` ----
      if (p === '/setup' && req.method === 'GET') {
        if (!isSetUp(store)) store = loadStore(file) // `npm run init` wrote a new token
        if (isSetUp(store) && !setupSession(req)) return send(res, 302, 'text/plain', '', { Location: '/login' })
        if (setupSession(req)) return send(res, 200, 'text/html; charset=utf-8', setupPage({ step: 'password' }))
        if (!setupTokenOk(store, url.searchParams.get('t'), now())) return send(res, 403, 'text/html; charset=utf-8', setupPage({ step: 'bad' }))
        const t = sessions.create('setup', 'setup')
        audit('setup link opened')
        // Drop the token from the address bar right away.
        return send(res, 302, 'text/plain', '', { Location: '/setup', 'Set-Cookie': cookie(t, 30 * 60) })
      }
      if (p.startsWith('/setup/')) {
        if (!setupSession(req)) return json(res, 401, { error: 'setup' })
        const b = await readBody(req)
        if (p === '/setup/password') {
          const why = passwordProblem(b?.password)
          if (why) return json(res, 400, { error: why })
          store.password = hashPassword(b.password); save(); audit('password set')
          return json(res, 200, { ok: true })
        }
        if (p === '/setup/passkey/options') { const opt = await regOptions(); return json(res, 200, { challengeId: putChallenge(opt.challenge, 'reg'), options: opt }) }
        if (p === '/setup/passkey/verify') return (await regVerify(b)) ? json(res, 200, { ok: true }) : json(res, 400, { error: 'passkey' })
        if (p === '/setup/finish') {
          if (!store.password) return json(res, 400, { error: 'password first' })
          const r = newRecoveryCodes(); store.recovery = r.stored
          delete store.setup; save()
          sessions.end(sessionCookie(req.headers.cookie))
          audit(`setup finished (${store.passkeys.length} passkey(s))`)
          return json(res, 200, { codes: r.codes }, { 'Set-Cookie': startSession(res, 'setup') })
        }
        return json(res, 404, { error: 'not found' })
      }

      // ---- sign-in ----
      if (p === '/login' && req.method === 'GET') {
        if (!isSetUp(store)) return send(res, 200, 'text/html; charset=utf-8', loginPage({ notSetUp: true }))
        if (full(req)) return send(res, 302, 'text/plain', '', { Location: '/' })
        return send(res, 200, 'text/html; charset=utf-8', loginPage({ passkeys: store.passkeys.length > 0, locked: lock.locked() ? lock.waitMinutes() : 0 }))
      }
      if (p.startsWith('/auth/') && req.method === 'POST') {
        if (p === '/auth/logout') {
          sessions.end(sessionCookie(req.headers.cookie)); audit('signed out')
          return json(res, 200, { ok: true }, { 'Set-Cookie': cookie('x'.repeat(20), 0) })
        }
        if (!isSetUp(store)) return json(res, 409, { error: 'not set up' })
        if (lock.locked()) return json(res, 429, { error: 'locked', minutes: lock.waitMinutes() })
        const b = await readBody(req)
        if (p === '/auth/passkey/options') {
          if (!store.passkeys.length) return json(res, 400, { error: 'no passkey' })
          const opt = await generateAuthenticationOptions({ rpID: o.rpId, userVerification: 'required', allowCredentials: store.passkeys.map((k) => ({ id: k.id, transports: k.transports as any })) })
          return json(res, 200, { challengeId: putChallenge(opt.challenge, 'auth'), options: opt })
        }
        if (p === '/auth/passkey/verify') {
          const expected = takeChallenge(b?.challengeId, 'auth')
          const key = store.passkeys.find((k) => k.id === b?.response?.id)
          let ok = false
          if (expected && key) {
            try {
              const v = await verifyAuthenticationResponse({
                response: b.response, expectedChallenge: expected, expectedOrigin: o.origin, expectedRPID: o.rpId, requireUserVerification: true,
                credential: { id: key.id, publicKey: Buffer.from(key.publicKey, 'base64url'), counter: key.counter, transports: key.transports as any },
              })
              if (v.verified) { key.counter = v.authenticationInfo.newCounter; save(); ok = true }
            } catch { ok = false }
          }
          if (!ok) { lock.fail(); audit('sign-in failed (passkey)'); return json(res, 401, { error: 'passkey' }) }
          return json(res, 200, { ok: true }, { 'Set-Cookie': startSession(res, 'passkey') })
        }
        if (p === '/auth/password') {
          // The fallback needs both: the password AND one unused recovery code.
          const pwOk = verifyPassword(String(b?.password ?? ''), store.password)
          const codeOk = pwOk && useRecoveryCode(store, b?.code)
          if (!codeOk) { lock.fail(); audit('sign-in failed (password + code)'); return json(res, 401, { error: 'password' }) }
          save()
          const left = store.recovery.filter((r) => !r.used).length
          return json(res, 200, { ok: true, codesLeft: left }, { 'Set-Cookie': startSession(res, 'password + recovery code') })
        }
        return json(res, 404, { error: 'not found' })
      }

      // ---- signed in: account page and passkey management ----
      if (p === '/account' && req.method === 'GET') {
        if (!full(req)) return send(res, 302, 'text/plain', '', { Location: '/login' })
        return send(res, 200, 'text/html; charset=utf-8', homePage({ passkeys: store.passkeys.length, codesLeft: store.recovery.filter((r) => !r.used).length, devices: (store.devices ?? []).filter((d) => d.expires > now()).length }))
      }
      if (p.startsWith('/account/') && req.method === 'POST') {
        if (!full(req)) return json(res, 401, { error: 'sign in' })
        const b = await readBody(req)
        if (p === '/account/passkey/options') { const opt = await regOptions(); return json(res, 200, { challengeId: putChallenge(opt.challenge, 'reg'), options: opt }) }
        if (p === '/account/passkey/verify') return (await regVerify(b)) ? json(res, 200, { ok: true }) : json(res, 400, { error: 'passkey' })
        if (p === '/account/recovery') {
          const r = newRecoveryCodes(); store.recovery = r.stored; save(); audit('new recovery codes')
          return json(res, 200, { codes: r.codes })
        }
        if (p === '/account/device') {
          const { key, device } = newDeviceKey(store, b?.label, now()); save(); audit(`device key made (${device.label})`)
          return json(res, 200, { key, id: device.id, days: 90 })
        }
        if (p === '/account/device/revoke') {
          const before = (store.devices ?? []).length
          store.devices = (store.devices ?? []).filter((d) => b?.id === '*' ? false : d.id !== b?.id); save()
          audit(`device key revoked (${before - store.devices.length})`)
          return json(res, 200, { ok: true, left: store.devices.length })
        }
        if (p === '/account/signout-all') {
          sessions.endAll(); audit('all sessions ended')
          return json(res, 200, { ok: true }, { 'Set-Cookie': cookie('x'.repeat(20), 0) })
        }
        return json(res, 404, { error: 'not found' })
      }

      // Anything else is the PC's screen, reached through Caddy and the tunnel
      // (WBS 5.5). Until then, a signed-in owner sees the account page.
      if (p === '/') return send(res, 302, 'text/plain', '', { Location: full(req) ? '/account' : '/login' })
      return send(res, 404, 'text/plain', 'not found')
    } catch (e) {
      audit(`error ${p}: ${String((e as Error)?.message || e).slice(0, 200)}`)
      return json(res, 500, { error: 'server' })
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.env.SALMA_GW_DIR || '/var/lib/salma-gateway'
  const rpId = process.env.SALMA_GW_RPID || 'whatsupsalma.crocobite.com'
  const port = Number(process.env.SALMA_GW_PORT) || 9080
  http.createServer(gatewayHandler({ dir, rpId, origin: `https://${rpId}`, log: (l) => console.log(l) }))
    .listen(port, '127.0.0.1', () => console.log(`Salma gateway on 127.0.0.1:${port} for https://${rpId} (data: ${dir})`))
}
