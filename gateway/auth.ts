// Sign-in core for whatsupsalma.crocobite.com (B5, WBS 5.4).
//
// The gateway stores only what sign-in needs: a password hash, the public keys
// of the owner's passkeys and hashes of one-time recovery codes. It never
// stores or sees a WhatsApp message: those stay on the home PC.

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

export type Passkey = { id: string; publicKey: string; counter: number; transports?: string[]; created: number; label?: string }
export type AuthStore = {
  version: 1
  password?: { salt: string; hash: string; N: number; r: number; p: number }
  passkeys: Passkey[]
  recovery: { hash: string; used: boolean }[]
  setup?: { hash: string; expires: number }
  /** B6: browser-extension keys (hashes only), made on the account page, revocable. */
  devices?: Device[]
}
export type Device = { id: string; hash: string; label: string; created: number; lastUsed: number | null; expires: number }

// ---- device keys for the Chrome extension (B6): "slm_" + 256 random bits, 90 days.
export const MAX_DEVICES = 5
export const DEVICE_DAYS = 90
export function newDeviceKey(store: AuthStore, label: string, now = Date.now()): { key: string; device: Device } {
  const key = 'slm_' + b64u(crypto.randomBytes(32))
  const device: Device = { id: b64u(crypto.randomBytes(6)), hash: sha256(key), label: String(label || 'Chrome').slice(0, 40), created: now, lastUsed: null, expires: now + DEVICE_DAYS * 86_400_000 }
  store.devices = [...(store.devices ?? []).filter((d) => d.expires > now), device].slice(-MAX_DEVICES)
  return { key, device }
}
/** Authorization: Bearer slm_… → the device, or null. */
export function deviceFor(store: AuthStore, header: string | undefined, now = Date.now()): Device | null {
  const m = /^Bearer\s+(slm_[A-Za-z0-9_-]{40,})\s*$/.exec(header || '')
  if (!m) return null
  const h = Buffer.from(sha256(m[1]))
  return (store.devices ?? []).find((d) => d.expires > now && crypto.timingSafeEqual(Buffer.from(d.hash), h)) ?? null
}

const b64u = (b: Buffer) => b.toString('base64url')
const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex')

// ---- password: scrypt (built into Node, no native addon). OWASP lists scrypt
// with N=2^17, r=8, p=1 as acceptable; 2^15 keeps a 1 vCPU VPS responsive and
// sign-in is also rate-limited. Stored parameters let us raise N later.
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, keylen: 32, maxmem: 64 * 1024 * 1024 }
export const MIN_PASSWORD = 12

export function hashPassword(pw: string): NonNullable<AuthStore['password']> {
  const salt = crypto.randomBytes(16)
  const hash = crypto.scryptSync(pw.normalize('NFKC'), salt, SCRYPT.keylen, SCRYPT)
  return { salt: b64u(salt), hash: b64u(hash), N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p }
}
export function verifyPassword(pw: string, rec: AuthStore['password']): boolean {
  if (!rec || typeof pw !== 'string') return false
  const want = Buffer.from(rec.hash, 'base64url')
  const got = crypto.scryptSync(pw.normalize('NFKC'), Buffer.from(rec.salt, 'base64url'), want.length, { N: rec.N, r: rec.r, p: rec.p, maxmem: SCRYPT.maxmem })
  return crypto.timingSafeEqual(want, got)
}
export function passwordProblem(pw: unknown): string | null {
  if (typeof pw !== 'string') return 'missing'
  if ([...pw].length < MIN_PASSWORD) return 'short'
  if ([...pw].length > 200) return 'long'
  if (/^(.)\1+$/.test(pw)) return 'weak'
  return null
}

// ---- recovery codes: 10 × "XXXX-XXXX", no look-alike letters, each works once.
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export function normalizeCode(c: unknown): string {
  return String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')
}
export function newRecoveryCodes(n = 10): { codes: string[]; stored: AuthStore['recovery'] } {
  const codes: string[] = []
  while (codes.length < n) {
    let s = ''
    for (const b of crypto.randomBytes(8)) s += ALPHA[b % ALPHA.length]
    codes.push(s.slice(0, 4) + '-' + s.slice(4))
  }
  return { codes, stored: codes.map((c) => ({ hash: sha256(normalizeCode(c)), used: false })) }
}
/** Marks the code used and returns true, or returns false. */
export function useRecoveryCode(store: AuthStore, code: unknown): boolean {
  const h = sha256(normalizeCode(code))
  const hit = store.recovery.find((r) => !r.used && crypto.timingSafeEqual(Buffer.from(r.hash), Buffer.from(h)))
  if (!hit) return false
  hit.used = true
  return true
}

// ---- setup token: printed once by `npm run init`, valid 30 minutes, single use.
export function newSetupToken(store: AuthStore, now = Date.now()): string {
  const t = b64u(crypto.randomBytes(24))
  store.setup = { hash: sha256(t), expires: now + 30 * 60_000 }
  return t
}
export function setupTokenOk(store: AuthStore, t: unknown, now = Date.now()): boolean {
  if (!store.setup || typeof t !== 'string' || now > store.setup.expires) return false
  const a = Buffer.from(store.setup.hash), b = Buffer.from(sha256(t))
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

// ---- lockout: 5 failed sign-ins in 15 minutes lock every sign-in path.
export class Lockout {
  fails: number[] = []
  max: number; windowMs: number; now: () => number
  constructor(max = 5, windowMs = 15 * 60_000, now: () => number = Date.now) { this.max = max; this.windowMs = windowMs; this.now = now }
  private prune() { const t = this.now(); this.fails = this.fails.filter((f) => t - f < this.windowMs) }
  locked(): boolean { this.prune(); return this.fails.length >= this.max }
  fail(): void { this.prune(); this.fails.push(this.now()) }
  /** Minutes until the oldest failure leaves the window. */
  waitMinutes(): number { this.prune(); return this.fails.length ? Math.ceil((this.windowMs - (this.now() - this.fails[0])) / 60_000) : 0 }
}

// ---- sessions: random 256-bit tokens in memory, 12 hours, lost on restart.
export type SessionKind = 'full' | 'setup'
export class Sessions {
  private map = new Map<string, { exp: number; kind: SessionKind; how: string }>()
  now: () => number
  constructor(now: () => number = Date.now) { this.now = now }
  create(kind: SessionKind, how: string, ttlMs = kind === 'full' ? 12 * 3600_000 : 30 * 60_000): string {
    const t = b64u(crypto.randomBytes(32))
    this.map.set(t, { exp: this.now() + ttlMs, kind, how })
    return t
  }
  get(t: string | undefined | null): { kind: SessionKind; how: string } | null {
    if (!t) return null
    const s = this.map.get(t)
    if (!s) return null
    if (this.now() > s.exp) { this.map.delete(t); return null }
    return { kind: s.kind, how: s.how }
  }
  end(t: string | undefined | null): void { if (t) this.map.delete(t) }
  endAll(): void { this.map.clear() }
  get size(): number { return this.map.size }
}

// ---- the store file (mode 600) ----
export function emptyStore(): AuthStore { return { version: 1, passkeys: [], recovery: [] } }
export function loadStore(file: string): AuthStore {
  try {
    const s = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (s && s.version === 1 && Array.isArray(s.passkeys) && Array.isArray(s.recovery)) return s
  } catch {}
  return emptyStore()
}
export function saveStore(file: string, s: AuthStore): void {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  const tmp = file + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(s, null, 2) + '\n', { mode: 0o600 })
  fs.renameSync(tmp, file)
}
export const isSetUp = (s: AuthStore) => !!s.password

/** Reads `__Host-salma=<token>` from a Cookie header. */
export function sessionCookie(header: string | undefined): string | null {
  const m = /(?:^|;\s*)__Host-salma=([A-Za-z0-9_-]{20,})/.exec(header || '')
  return m ? m[1] : null
}
