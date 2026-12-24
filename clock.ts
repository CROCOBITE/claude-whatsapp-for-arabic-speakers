// The PC clock can be hours wrong (a flat motherboard battery, or Windows time
// sync failing). Everything that depends on the hour then goes wrong: the
// end-of-day summary, quiet hours, draft expiry, the times in the log.
//
// This module asks trusted servers for the time (the `Date` header of a HEAD
// request over https) and, when the PC is off by more than a minute, makes
// Date.now() and new Date() return the right time in this process. It never
// changes the clock of the PC itself: that needs administrator rights.

export const TIME_HOSTS = ['https://web.whatsapp.com/', 'https://www.google.com/generate_204', 'https://github.com/']
/** Smaller differences are normal and left alone. */
export const MIN_SKEW_MS = 60_000
/** Two servers must agree this closely before a correction is believed. */
export const AGREE_MS = 30_000

export interface ClockState { offsetMs: number; checkedAt: number | null }
type Fetch = (url: string, init: any) => Promise<{ headers: { get(n: string): string | null } }>

const RealDate = globalThis.Date
let offsetMs = 0
let installed = false

/** What the PC itself believes, uncorrected. */
export const pcNow = (): number => RealDate.now()
export const clockOffsetMs = (): number => offsetMs

/** Make Date.now() and new Date() (no arguments) include the correction. */
export function installClock(): void {
  if (installed) return
  installed = true
  const now = () => RealDate.now() + offsetMs
  globalThis.Date = new Proxy(RealDate, {
    construct: (t, args, nt) => Reflect.construct(t, args.length ? args : [now()], nt),
    apply: () => new RealDate(now()).toString(),
    get: (t, p, r) => (p === 'now' ? now : Reflect.get(t, p, r)),
  }) as DateConstructor
}
/** Tests only. */
export function uninstallClock(): void { globalThis.Date = RealDate; installed = false; offsetMs = 0 }
export function setClockOffset(ms: number): void { offsetMs = Math.round(ms) }

/** One server's (real time − PC time), or null when it did not answer in time. */
export async function measureOffset(url: string, f: Fetch, timeoutMs = 4000, pc: () => number = pcNow): Promise<number | null> {
  try {
    const t0 = performance.now(), start = pc()
    const r = await f(url, { method: 'HEAD', redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) })
    const t = RealDate.parse(r.headers.get('date') ?? '')
    if (!Number.isFinite(t)) return null
    // Header has whole seconds (+500 ms on average); the answer is half a round trip old.
    return t + 500 - (start + (performance.now() - t0) / 2)
  } catch { return null }
}

/** The correction to use, or null when it cannot be known (offline, or servers disagree). */
export function decideOffset(measured: (number | null)[]): number | null {
  const ok = measured.filter((m): m is number => m !== null)
  if (ok.some((m) => Math.abs(m) < MIN_SKEW_MS)) return 0 // one honest server says the PC is right
  for (let i = 0; i < ok.length; i++) {
    for (let j = i + 1; j < ok.length; j++) {
      if (Math.abs(ok[i] - ok[j]) <= AGREE_MS) return Math.round((ok[i] + ok[j]) / 2)
    }
  }
  return null
}

/** When the PC clock jumps by about the correction, somebody just fixed it. */
export function wasFixed(jumpMs: number, offset: number): boolean {
  return offset !== 0 && Math.abs(jumpMs - offset) < MIN_SKEW_MS
}

export interface ClockOpts {
  log: (m: string) => void
  /** Called after every completed check, and when the PC clock was fixed. */
  onState?: (s: ClockState) => void
  /** Called when the corrected time itself moved. */
  onShift?: () => void
  fetch?: Fetch
  hosts?: string[]
}

export async function checkClock(o: ClockOpts): Promise<boolean> {
  const f = o.fetch ?? (globalThis.fetch as any as Fetch)
  const next = decideOffset(await Promise.all((o.hosts ?? TIME_HOSTS).map((h) => measureOffset(h, f))))
  if (next === null) return false
  // Jitter of a second or two is not news.
  if (Math.abs(next - offsetMs) > 5000 || (next === 0 && offsetMs !== 0)) {
    setClockOffset(next)
    const min = Math.round(Math.abs(next) / 60_000)
    o.log(next === 0 ? 'clock: the PC clock is right again'
      : `clock: the PC clock is ${Math.floor(min / 60)} h ${min % 60} min ${next > 0 ? 'behind' : 'ahead'}; corrected inside Salma`)
    o.onShift?.()
  }
  o.onState?.({ offsetMs, checkedAt: RealDate.now() + offsetMs })
  return true
}

/** First check now, then every 30 minutes (every minute until one succeeds). */
export async function startClock(o: ClockOpts): Promise<void> {
  installClock()
  let last = 0 // performance.now() of the last good check
  let good = false, busy = false
  const run = async () => {
    if (busy) return
    busy = true
    try { good = await checkClock(o); last = performance.now() } finally { busy = false }
  }
  let pc = pcNow(), mono = performance.now()
  setInterval(() => {
    const p = pcNow(), m = performance.now()
    const jump = (p - pc) - (m - mono)
    pc = p; mono = m
    if (Math.abs(jump) > 5000) {
      if (wasFixed(jump, offsetMs)) {
        setClockOffset(0)
        o.log('clock: the PC clock was fixed; no correction needed')
        o.onState?.({ offsetMs, checkedAt: RealDate.now() })
      }
      void run()
    } else if (m - last > (good ? 30 * 60_000 : 60_000)) void run()
  }, 10_000).unref()
  await run()
  if (!good) o.log('clock: could not check the time online yet; using the PC clock')
}
