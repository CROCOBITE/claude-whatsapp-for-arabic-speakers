// TV screen (work package 6): a read-only page for Samsung (Tizen) and
// Android TVs on the home network. It shows what the assistant sees and what
// waits for the owner's approval; it can never send, approve or block. Those
// stay in the owner's phone (human first).
//
// Pure parts (TvFeed, maskLabel, tvPage) are tested directly; startTvServer
// is a small node:http wrapper.

import { appPage, APP_MANIFEST, APP_SW, appKeyOk, appSigOk, AppChallenges, parseAppAction, type AppAction, type AppFeed } from './app.ts'
import http from 'node:http'
import fs from 'node:fs'
import crypto from 'node:crypto'
import type { ArchiveView, ArchiveLock, ArchiveChat } from './tv-archive.ts'

export type TvLevel = 1 | 2 | 3
export type TvStatus = 'new' | 'draft' | 'answered' | 'no_reply' | 'spam_suspect'

export interface TvInbound { chatId: string; name: string; text: string; level: TvLevel; ts: number; status: TvStatus }
export interface TvDraft { code: string; chatId: string; name: string; text: string; inbound: string; ts: number }
export interface TvSent { name: string; how: 'draft' | 'voice' | 'qa' | 'clarify'; text: string; ts: number }

/** One bubble of the mind map: who, how many today, highest importance. */
export interface TvLeaf { name: string; count: number; level: TvLevel }
interface Tally { name: string; count: number; level: TvLevel }

export interface TvSnapshot {
  privacy: boolean
  inbox: Array<{ name: string; text: string; level: TvLevel; status: TvStatus; time: string }>
  draft: { code: string; name: string; text: string; inbound: string; time: string } | null
  pendingDrafts: number
  sent: Array<{ name: string; how: TvSent['how']; text: string; time: string }>
  groups: Array<{ name: string; who: string; text: string; time: string }>
  statuses: Array<{ name: string; text: string; time: string }>
  totals: { groups: number; statuses: number }
  map: { people: TvLeaf[]; groups: TvLeaf[]; statuses: TvLeaf[] }
  stats: { urgent: number; drafts: number; answered: number; today: number }
  urgent: { name: string; text: string; reasons: string[]; time: string } | null
  reading: { text: string } | null
  /** Salma speaks new messages on the TV (CR-07): on/off, and the clip ids, oldest first. */
  speak: boolean
  say: string[]
  version: number
}

const HIDDEN = '•••'

/** ruleImportance reasons ("vip", "words:a,b", "repeated:5", "brain") in words. */
export function reasonLabels(reasons: string[]): string[] {
  return reasons.map((r) => r === 'vip' ? 'مِنَ المُهِمِّينَ'
    : r === 'brain' ? 'تَقْدِيرُ المُسَاعِدِ'
    : r.startsWith('words:') ? r.slice(6).split(',').map((w) => `«${w}»`).join(' ')
    : r.startsWith('repeated:') ? `${r.slice(9)} رَسَائِلَ فِي دَقَائِقَ`
    : r)
}

/** Long digit runs (phone numbers) keep only their ends: "+20 1012 345 678" → "+20 10•••678". */
export function maskLabel(label: string): string {
  return String(label ?? '').replace(/\+?\d[\d\s\-]{6,}\d/g, (m) => {
    const d = m.replace(/[^\d+]/g, '')
    // Isolated left-to-right so the number reads the right way in Arabic text.
    return `\u2066${d.slice(0, 5)}${HIDDEN}${d.slice(-3)}\u2069`
  })
}

function hhmm(tsMs: number, tz?: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz }).format(tsMs)
  } catch {
    const d = new Date(tsMs)
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }
}

const AR_DAYS = ['الأَحَدَ', 'الاثْنَيْنِ', 'الثُّلَاثَاءَ', 'الأَرْبِعَاءَ', 'الخَمِيسَ', 'الجُمُعَةَ', 'السَّبْتَ']
/** "14:05" today, "الأَحَدَ 14:05" on an older day (refilled rows, the archive). */
export function whenLabel(tsMs: number, nowMs: number, tz?: string): string {
  if (dayKey(tsMs, tz) === dayKey(nowMs, tz)) return hhmm(tsMs, tz)
  let wd = new Date(tsMs).getDay()
  try { wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: tz }).format(tsMs)) } catch {}
  return `${AR_DAYS[wd] ?? ''} ${hhmm(tsMs, tz)}`.trim()
}

function dayKey(tsMs: number, tz?: string): string {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(tsMs) } catch { return new Date(tsMs).toDateString() }
}

/**
 * What the TV shows, kept in memory only (a restart starts clean). Message
 * text is clipped; in privacy mode no message text leaves the feed at all.
 */
// Keep the phone's screen on (CR-08), the way a video player does: a 2-second
// black 16x16 H.264 clip, muted and looped. Works on plain http, where the
// Wake Lock API is not offered (it needs https).
/** A soft two-note chime (0.45 s, 22.05 kHz mono WAV), played on the first
 *  tap so the owner hears that sound works, and so iOS unlocks the element. */
export const TEST_TONE_WAV = (() => {
  const rate = 22050, n = Math.round(rate * 0.45), data = Buffer.alloc(n * 2)
  for (let i = 0; i < n; i++) {
    const t = i / rate, f = t < 0.2 ? 660 : 880, local = t < 0.2 ? t : t - 0.2, len = t < 0.2 ? 0.2 : 0.25
    const env = Math.min(1, local / 0.01) * Math.max(0, 1 - local / len)
    data.writeInt16LE(Math.round(Math.sin(2 * Math.PI * f * t) * env * 0.35 * 32767), i * 2)
  }
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12)
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24)
  h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40)
  return Buffer.concat([h, data])
})()
const KEEP_AWAKE_MP4 = Buffer.from('AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAMrbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAB9AAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAlV0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAB9AAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAABAAAAAQAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAfQAAAAAAABAAAAAAHNbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAABAAAAAgABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABeG1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAThzdGJsAAAAuHN0c2QAAAAAAAAAAQAAAKhhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAABAAEABIAAAASAAAAAAAAAABFUxhdmM2MC4zMS4xMDIgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAALmF2Y0MBQsAK/+EAFmdCwArZHsBEAAADAAQAAAMACDxImSABAAVoy4PLIAAAABBwYXNwAAAAAQAAAAEAAAAUYnRydAAAAAAAAApAAAAKQAAAABhzdHRzAAAAAAAAAAEAAAACAABAAAAAABRzdHNzAAAAAAAAAAEAAAABAAAAHHN0c2MAAAAAAAAAAQAAAAEAAAACAAAAAQAAABxzdHN6AAAAAAAAAAAAAAACAAAChgAAAAoAAAAUc3RjbwAAAAAAAAABAAADWwAAAGJ1ZHRhAAAAWm1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAG1kaXJhcHBsAAAAAAAAAAAAAAAALWlsc3QAAAAlqXRvbwAAAB1kYXRhAAAAAQAAAABMYXZmNjAuMTYuMTAwAAAACGZyZWUAAAKYbWRhdAAAAnAGBf//bNxF6b3m2Ui3lizYINkj7u94MjY0IC0gY29yZSAxNjQgcjMxMDggMzFlMTlmOSAtIEguMjY0L01QRUctNCBBVkMgY29kZWMgLSBDb3B5bGVmdCAyMDAzLTIwMjMgLSBodHRwOi8vd3d3LnZpZGVvbGFuLm9yZy94MjY0Lmh0bWwgLSBvcHRpb25zOiBjYWJhYz0wIHJlZj0zIGRlYmxvY2s9MTowOjAgYW5hbHlzZT0weDE6MHgxMTEgbWU9aGV4IHN1Ym1lPTcgcHN5PTEgcHN5X3JkPTEuMDA6MC4wMCBtaXhlZF9yZWY9MSBtZV9yYW5nZT0xNiBjaHJvbWFfbWU9MSB0cmVsbGlzPTEgOHg4ZGN0PTAgY3FtPTAgZGVhZHpvbmU9MjEsMTEgZmFzdF9wc2tpcD0xIGNocm9tYV9xcF9vZmZzZXQ9LTIgdGhyZWFkcz0xIGxvb2thaGVhZF90aHJlYWRzPTEgc2xpY2VkX3RocmVhZHM9MCBucj0wIGRlY2ltYXRlPTEgaW50ZXJsYWNlZD0wIGJsdXJheV9jb21wYXQ9MCBjb25zdHJhaW5lZF9pbnRyYT0wIGJmcmFtZXM9MCB3ZWlnaHRwPTAga2V5aW50PTI1MCBrZXlpbnRfbWluPTEgc2NlbmVjdXQ9NDAgaW50cmFfcmVmcmVzaD0wIHJjX2xvb2thaGVhZD00MCByYz1jcmYgbWJ0cmVlPTEgY3JmPTIzLjAgcWNvbXA9MC42MCBxcG1pbj0wIHFwbWF4PTY5IHFwc3RlcD00IGlwX3JhdGlvPTEuNDAgYXE9MToxLjAwAIAAAAAOZYiEBb///w9FAAFPf4AAAAAGQZo4CvqA', 'base64')

// ---------------------------------------------------------------------------
// Spoken notices (CR-07): MP3 clips in memory, a few minutes long-lived.
// ---------------------------------------------------------------------------

export class TvSpeech {
  private clips: Array<{ id: string; mp3: Buffer; ts: number }> = []
  private now: () => number
  constructor(opts: { now?: () => number } = {}) { this.now = opts.now ?? Date.now }
  private prune(): void {
    const t = this.now()
    this.clips = this.clips.filter((c) => t - c.ts < 10 * 60_000).slice(-10)
  }
  put(mp3: Buffer): string {
    const id = crypto.randomBytes(6).toString('hex')
    this.clips.push({ id, mp3, ts: this.now() })
    this.prune()
    return id
  }
  get(id: string): Buffer | null {
    this.prune()
    return this.clips.find((c) => c.id === id)?.mp3 ?? null
  }
  ids(): string[] { this.prune(); return this.clips.map((c) => c.id) }
}

/**
 * What Salma says for a new message. Privacy mode: the name only. A number
 * that is not a saved contact is not read digit by digit; links are not read.
 */
export function speechScript(m: { name: string; text: string; level: TvLevel; privacy: boolean; voice?: boolean }): string {
  const who = /\d{6,}/.test(m.name.replace(/[\s+()\-•.]/g, '')) || !m.name.trim() ? 'رَقْمٍ غَيْرِ مَحْفُوظٍ' : m.name.replace(/[\u200e\u200f\u202a-\u202e]/g, '').trim().slice(0, 60)
  const kind = m.level === 3 ? 'رِسَالَةٌ عَاجِلَةٌ' : m.voice ? 'رِسَالَةٌ صَوْتِيَّةٌ' : 'رِسَالَةٌ جَدِيدَةٌ'
  const head = `${kind} مِنْ ${who}.`
  if (m.privacy) return head
  let body = String(m.text ?? '')
    .replace(/^🎤\s*/, '')
    .replace(/https?:\/\/\S+|www\.\S+/gi, ' رَابِطٌ ')
    .replace(/\s+/g, ' ')
    .trim()
  if (/^\[[^\]]*\]$/.test(body)) body = '' // "[image]" and other placeholders
  if (body.length > 300) body = body.slice(0, 300).replace(/\s+\S*$/, '') + '…'
  return body ? `${head} ${body}` : head
}

export class TvFeed {
  private inbox: TvInbound[] = []
  private drafts = new Map<string, TvDraft>()
  private sentList: TvSent[] = []
  private urgentNow: { name: string; text: string; reasons: string[]; ts: number; until: number } | null = null
  private readingNow: { text: string; until: number } | null = null
  private groupList: Array<{ id?: string; name: string; who: string; text: string; ts: number }> = []
  private statusList: Array<{ name: string; text: string; ts: number }> = []
  private tally = { people: new Map<string, Tally>(), groups: new Map<string, Tally>(), statuses: new Map<string, Tally>() }
  private counts = { day: '', urgent: 0, answered: 0, today: 0 }
  privacy = false
  version = 0
  /** Spoken notices; speakOn is set from config.tv.speak. */
  readonly speech = new TvSpeech()
  speakOn = false

  private opts: { tz?: string; urgentMs?: number; clip?: number; now?: () => number }
  constructor(opts: { tz?: string; urgentMs?: number; clip?: number; now?: () => number } = {}) { this.opts = opts }

  private now(): number { return this.opts.now ? this.opts.now() : Date.now() }
  private clip(s: string): string {
    const max = this.opts.clip ?? 280
    const t = String(s ?? '').replace(/\s+/g, ' ').trim()
    return t.length > max ? t.slice(0, max - 1) + '…' : t
  }
  private bump(): void {
    const day = dayKey(this.now(), this.opts.tz)
    if (this.counts.day !== day) this.newDay(day)
    this.version++
  }
  private newDay(day: string): void {
    this.counts = { day, urgent: 0, answered: 0, today: 0 }
    this.tally = { people: new Map(), groups: new Map(), statuses: new Map() }
  }
  private count(kind: 'people' | 'groups' | 'statuses', id: string, name: string, level: TvLevel = 1): void {
    const m = this.tally[kind]
    const t = m.get(id)
    m.set(id, { name: this.clip(name), count: (t?.count ?? 0) + 1, level: Math.max(level, t?.level ?? 1) as TvLevel })
    if (m.size > 2000) m.delete(m.keys().next().value!)
  }

  /** A message in a group: shown under "groups", never answered. */
  group(g: { id: string; name: string; who: string; text: string }): void {
    this.bump()
    this.count('groups', g.id, g.name)
    this.groupList.unshift({ id: g.id, name: this.clip(g.name), who: this.clip(g.who), text: this.clip(g.text), ts: this.now() })
    if (this.groupList.length > 100) this.groupList.length = 100
  }

  /** A status post: shown under "status", never urgent, never answered. */
  status(s: { id: string; name: string; text: string }): void {
    this.bump()
    this.count('statuses', s.id, s.name)
    this.statusList.unshift({ name: this.clip(s.name), text: this.clip(s.text), ts: this.now() })
    if (this.statusList.length > 100) this.statusList.length = 100
  }

  inbound(i: { chatId: string; name: string; text: string; level: TvLevel }): void {
    this.bump()
    this.counts.today++
    if (i.level === 3) this.counts.urgent++
    this.inbox.unshift({ chatId: i.chatId, name: this.clip(i.name), text: this.clip(i.text), level: i.level, ts: this.now(), status: 'new' })
    if (this.inbox.length > 100) this.inbox.length = 100
    this.count('people', i.chatId, i.name, i.level)
  }

  /** Status of the newest message from a chat. */
  mark(chatId: string, status: TvStatus): void {
    const m = this.inbox.find((x) => x.chatId === chatId)
    if (m) { m.status = status; this.bump() }
  }

  urgent(u: { name: string; text: string; reasons: string[] }): void {
    this.bump()
    const t = this.now()
    this.urgentNow = { name: this.clip(u.name), text: this.clip(u.text), reasons: reasonLabels(u.reasons.slice(0, 4)), ts: t, until: t + (this.opts.urgentMs ?? 60_000) }
  }

  draftProposed(d: { code: string; chatId: string; name: string; text: string }): void {
    this.bump()
    const inbound = this.inbox.find((x) => x.chatId === d.chatId)?.text ?? ''
    this.drafts.set(d.code, { code: d.code, chatId: d.chatId, name: this.clip(d.name), text: this.clip(d.text), inbound, ts: this.now() })
    this.mark(d.chatId, 'draft')
    if (this.drafts.size > 50) this.drafts.delete(this.drafts.keys().next().value!)
  }

  draftClosed(code: string): void {
    if (this.drafts.delete(code)) this.bump()
  }

  sent(s: { chatId: string; name: string; how: TvSent['how']; text: string }): void {
    this.bump()
    this.counts.answered++
    this.sentList.unshift({ name: this.clip(s.name), how: s.how, text: this.clip(s.text), ts: this.now() })
    if (this.sentList.length > 50) this.sentList.length = 50
    this.mark(s.chatId, 'answered')
  }

  reading(text: string, ms: number): void {
    this.bump()
    this.readingNow = { text: this.clip(text), until: this.now() + ms }
  }

  setPrivacy(on: boolean): void { this.privacy = on; this.bump() }

  /** A group's real name arrived later: fix the rows already on the screen. */
  renameGroup(id: string, name: string): void {
    const n = this.clip(name); let hit = false
    for (const g of this.groupList) if (g.id === id && g.name !== n) { g.name = n; hit = true }
    const t = this.tally.groups.get(id); if (t) { t.name = n; hit = true }
    if (hit) this.bump()
  }

  /**
   * CR-14: after a restart, refill the inbox and the groups list from the
   * archive (last 7 days, ts in seconds, newest first). Only into empty
   * lists, never spoken, and today's counts come back with it.
   */
  seed(r: { inbox: Array<{ chatId: string; name: string; text: string; ts: number; answered: boolean }>; groups: Array<{ chatId: string; name: string; who: string; text: string; ts: number }> }): void {
    this.bump()
    const today = this.counts.day
    if (!this.inbox.length) {
      for (const m of r.inbox.slice(0, 100)) {
        const ts = m.ts * 1000
        this.inbox.push({ chatId: m.chatId, name: this.clip(m.name), text: this.clip(m.text), level: 1, ts, status: m.answered ? 'answered' : 'new' })
        if (dayKey(ts, this.opts.tz) === today) { this.counts.today++; this.count('people', m.chatId, m.name) }
      }
    }
    if (!this.groupList.length) {
      for (const g of r.groups.slice(0, 100)) {
        const ts = g.ts * 1000
        this.groupList.push({ id: g.chatId, name: this.clip(g.name), who: this.clip(g.who), text: this.clip(g.text), ts })
        if (dayKey(ts, this.opts.tz) === today) this.count('groups', g.chatId, g.name)
      }
    }
  }

  /** isPending: the draft store's word on whether a code still waits (expired, rejected or sent drafts drop off). */
  snapshot(isPending: (code: string) => boolean = () => true): TvSnapshot {
    const t = this.now()
    const tz = this.opts.tz
    if (this.counts.day !== dayKey(t, tz)) this.newDay(dayKey(t, tz))
    for (const code of [...this.drafts.keys()]) if (!isPending(code)) this.drafts.delete(code)
    const p = this.privacy
    const text = (s: string) => (p ? HIDDEN : s)
    const name = (s: string) => maskLabel(s)
    const sum = (m: Map<string, Tally>) => { let n = 0; for (const x of m.values()) n += x.count; return n }
    const leaves = (m: Map<string, Tally>): TvLeaf[] => [...m.values()].sort((a, b) => b.level - a.level || b.count - a.count).slice(0, 6).map((x) => ({ name: name(x.name), count: x.count, level: x.level }))
    const pending = [...this.drafts.values()].sort((a, b) => a.ts - b.ts)
    const d = pending[0]
    const u = this.urgentNow && this.urgentNow.until > t ? this.urgentNow : null
    const r = this.readingNow && this.readingNow.until > t ? this.readingNow : null
    return {
      privacy: p,
      inbox: this.inbox.map((m) => ({ name: name(m.name), text: text(m.text), level: m.level, status: m.status, time: whenLabel(m.ts, t, tz) })),
      draft: d ? { code: d.code, name: name(d.name), text: text(d.text), inbound: text(d.inbound), time: hhmm(d.ts, tz) } : null,
      pendingDrafts: pending.length,
      sent: this.sentList.map((s) => ({ name: name(s.name), how: s.how, text: text(s.text), time: hhmm(s.ts, tz) })),
      groups: this.groupList.map((g) => ({ name: name(g.name), who: name(g.who), text: text(g.text), time: whenLabel(g.ts, t, tz) })),
      statuses: this.statusList.map((x) => ({ name: name(x.name), text: text(x.text), time: hhmm(x.ts, tz) })),
      totals: { groups: sum(this.tally.groups), statuses: sum(this.tally.statuses) },
      map: { people: leaves(this.tally.people), groups: leaves(this.tally.groups), statuses: leaves(this.tally.statuses) },
      stats: { urgent: this.counts.urgent, drafts: pending.length, answered: this.counts.answered, today: this.counts.today },
      urgent: u ? { name: name(u.name), text: text(u.text), reasons: u.reasons, time: hhmm(u.ts, tz) } : null,
      reading: r ? { text: text(r.text) } : null,
      speak: this.speakOn,
      say: this.speakOn ? this.speech.ids() : [],
      version: this.version,
    }
  }
}

// ---------------------------------------------------------------------------
// Access token
// ---------------------------------------------------------------------------

export function newTvToken(): string {
  return crypto.randomBytes(18).toString('base64url')
}

/** Six digits, typed once on the TV with the remote's number keys. */
export function newTvPin(): string {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0')
}

/**
 * The screen cookie: HttpOnly, SameSite=Strict, one year; Secure when the
 * request came over HTTPS (B5, through Caddy). LAN screens use plain http,
 * because TV browsers reject self-signed certificates.
 */
export function screenCookie(token: string, req: { headers: Record<string, string | string[] | undefined> }): string {
  const https = String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim() === 'https'
  return `tvk=${encodeURIComponent(token)}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Strict${https ? '; Secure' : ''}`
}

/** The tvk cookie the TV keeps after a correct PIN. */
export function cookieToken(header: string | undefined): string | null {
  if (!header) return null
  for (const part of header.split(';')) {
    const i = part.indexOf('=')
    if (i > 0 && part.slice(0, i).trim() === 'tvk') return decodeURIComponent(part.slice(i + 1).trim())
  }
  return null
}

export function tokenOk(given: string | null | undefined, expected: string): boolean {
  if (!given || !expected) return false
  const a = Buffer.from(given)
  const b = Buffer.from(expected)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

// ---------------------------------------------------------------------------
// The page. Old TV browsers (Tizen 2.4+, Android WebView): ES5 only, XHR, no
// modules. Every value from the feed goes in with textContent, never as HTML:
// message text is written by strangers.
// ---------------------------------------------------------------------------

export function tvPage(opts: { big?: boolean } = {}): string {
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>شاشة المساعد</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Cairo:wght@400;600;700&display=swap" rel="stylesheet">
<style>
html,body{margin:0;height:100%;background:#06080c;overflow:hidden}
#stage{position:absolute;top:0;left:0;width:1920px;height:1080px;box-sizing:border-box;padding:40px 56px;color:#f1f5f9;font-family:Cairo,Tahoma,sans-serif;display:flex;flex-direction:column;transform-origin:0 0}
.row{display:flex;align-items:center}
.glass{background:rgba(255,255,255,0.04);border:1px solid rgba(212,175,55,0.2);border-radius:24px}
header{justify-content:space-between;margin-bottom:28px}
h1{margin:0 0 0 20px;font-family:Amiri,serif;font-size:52px;color:#d4af37;line-height:1.2}
.pill{font-size:24px;border-radius:999px;padding:6px 20px;margin-left:16px;border:1px solid rgba(212,175,55,0.35);color:#fbbf24}
.ok{color:#5eead4;border-color:rgba(94,234,212,0.4)}
.off{color:#94a3b8;border-color:rgba(148,163,184,0.35)}
#date{font-size:26px;color:#cbd5e1;margin-left:24px}
#clock{font-size:72px;font-weight:700;direction:ltr;line-height:1}
main{flex:1;min-height:0;display:flex}
#inbox{width:520px;padding:28px;box-sizing:border-box;overflow:hidden;display:flex;flex-direction:column}
.scr{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-left:12px}
.scr:focus{outline:2px solid rgba(251,191,36,0.6);outline-offset:4px}
.scr::-webkit-scrollbar{width:12px}.scr::-webkit-scrollbar-thumb{background:rgba(212,175,55,0.5);border-radius:6px}.scr::-webkit-scrollbar-track{background:rgba(255,255,255,0.05);border-radius:6px}
nav{display:flex;margin-bottom:20px}
nav button{font:600 26px Cairo,Tahoma,sans-serif;color:#cbd5e1;background:rgba(255,255,255,0.04);border:1px solid rgba(212,175,55,0.25);border-radius:16px;padding:8px 28px;margin-left:16px;cursor:pointer}
nav button.on{background:#d4af37;color:#06080c}
nav button:focus{outline:3px solid #5eead4}
nav b{font-weight:700;margin-right:10px}
.pane{flex:1;min-height:0;padding:28px;box-sizing:border-box;display:none;flex-direction:column}
.pane .mx{white-space:normal;word-wrap:break-word}
.none{font-size:28px;color:#94a3b8;padding:24px 0}
[hidden]{display:none!important}
#arch .lockbox{max-width:620px;margin:20px auto;text-align:center}
#arch input{font:600 30px Cairo,Tahoma,sans-serif;background:#0d1117;color:#f1f5f9;border:1px solid rgba(212,175,55,0.4);border-radius:14px;padding:10px 16px;box-sizing:border-box;min-height:60px}
#arch input.pin{direction:ltr;text-align:center;letter-spacing:12px;width:280px}
#arch button.big,#arch .chat{font:600 26px Cairo,Tahoma,sans-serif;border-radius:14px;cursor:pointer;min-height:60px}
#arch button.big{background:#d4af37;color:#06080c;border:0;padding:8px 30px;margin:12px}
#arch button.ghost{background:transparent;color:#f1f5f9;border:1px solid rgba(212,175,55,0.35)}
#arch button:focus,#arch input:focus{outline:3px solid #5eead4}
#arch .chat{display:block;width:100%;text-align:right;background:rgba(255,255,255,0.03);color:#f1f5f9;border:1px solid rgba(212,175,55,0.2);padding:12px 18px;margin:0 0 10px}
#arch .chat small{display:block;font:400 22px Cairo,Tahoma,sans-serif;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#arch .bar{display:flex;align-items:center;margin-bottom:14px}#arch .bar input{flex:1}
#arch .err{color:#fb7185;font-size:24px;min-height:34px}
#arch .bub{max-width:80%;margin:0 0 10px;padding:10px 16px;border-radius:16px;background:rgba(255,255,255,0.05);font-size:26px;white-space:pre-wrap;word-wrap:break-word;unicode-bidi:plaintext}
#arch .bub.o{margin-right:auto;background:rgba(212,175,55,0.16)}#arch .bub i{display:block;font-style:normal;font-size:20px;color:#94a3b8}
.phone #arch input,.phone #arch button.big,.phone #arch .chat{font-size:18px;min-height:50px}.phone #arch .bub{font-size:17px}.phone #arch .chat small,.phone #arch .bub i{font-size:14px}.phone #arch input.pin{width:220px;letter-spacing:8px}.phone #arch .bar{flex-wrap:wrap}.phone #arch .bar input{flex:1 1 100%;margin-bottom:8px}.phone #arch .bar button.big{margin:0 0 0 8px;padding:6px 18px}
#map{position:relative;padding:0;overflow:hidden}
#map svg{position:absolute;top:0;left:0}
.node{position:absolute;box-sizing:border-box;text-align:center;border-radius:18px;border:2px solid;background:#0d1118;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hub{font-weight:700;font-size:28px;line-height:60px;height:64px;padding:0 16px}
.leaf{unicode-bidi:plaintext;font-size:22px;line-height:44px;height:48px;padding:0 14px;border-width:1px;color:#f1f5f9}
.core{font-family:Amiri,serif;font-size:36px;font-weight:700;line-height:96px;height:100px;border-radius:50px;background:#d4af37;color:#06080c;border-color:#d4af37}
#center{flex:1;min-width:0;margin:0 28px;display:flex;flex-direction:column}
aside{width:440px;display:flex;flex-direction:column}
h2{margin:0 0 16px;font-size:32px;color:#d4af37}
.msg{display:flex;padding:16px 18px;border-radius:16px;margin-bottom:14px;border:1px solid rgba(255,255,255,0.06);background:rgba(255,255,255,0.02)}
.msg.l3{background:rgba(244,63,94,0.10);border-color:rgba(244,63,94,0.45)}
.msg.l2{background:rgba(212,175,55,0.08);border-color:rgba(212,175,55,0.35)}
.dot{flex:none;width:14px;height:14px;border-radius:50%;margin:12px 0 0 16px;background:#64748b}
.l3 .dot{background:#f43f5e}.l2 .dot{background:#fbbf24}
.mb{flex:1;min-width:0}
.mh{display:flex;justify-content:space-between}
.mn{font-size:26px;font-weight:700}
.mt{font-size:22px;color:#94a3b8;direction:ltr}
.mx{font-size:24px;color:#cbd5e1;line-height:1.5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ms{font-size:20px;color:#94a3b8}.l3 .ms{color:#fb7185}.l2 .ms{color:#fbbf24}
#current{padding:32px 36px;margin-bottom:24px}
.sub{font-size:28px;color:#94a3b8}
.quote{margin:12px 0 0;font-family:Amiri,serif;font-size:44px;line-height:1.7;max-height:224px;overflow:hidden}
#draft{flex:1;min-height:0;border:2px solid #d4af37;border-radius:24px;padding:32px 36px;background:#100f0c;display:flex;flex-direction:column;overflow:hidden}
.dh{justify-content:space-between}
.dt{font-size:28px;font-weight:700;color:#d4af37}
#dcode{font-size:30px;font-weight:700;color:#06080c;background:#fbbf24;border-radius:12px;padding:4px 18px;direction:ltr}
#dtext{margin:18px 0;font-family:Amiri,serif;font-size:46px;line-height:1.8;overflow:hidden;flex:1;min-height:0}
.how{flex-wrap:wrap}.how span{white-space:nowrap;font-size:24px;border-radius:14px;padding:10px 18px;margin:0 0 12px 16px;border:1px solid}
.h1{color:#5eead4;border-color:rgba(94,234,212,0.45)}.h2{color:#fb7185;border-color:rgba(244,63,94,0.45)}.h3{color:#fbbf24;border-color:rgba(212,175,55,0.35)}
#empty{flex:1;display:flex;align-items:center;justify-content:center;font-size:40px;color:#94a3b8;font-family:Amiri,serif}
.stats{display:flex;flex-wrap:wrap;margin:-8px -8px 16px}
.stat{width:204px;box-sizing:border-box;margin:8px;padding:20px;border-radius:20px}
.sv{font-size:52px;font-weight:700;line-height:1.1}.sl{font-size:22px;color:#cbd5e1}
#sent{flex:1;min-height:0;padding:24px 28px;overflow:hidden;display:flex;flex-direction:column}
.sr{padding-bottom:12px;margin-bottom:12px;border-bottom:1px solid rgba(212,175,55,0.12)}
.sw{font-size:22px}.sh{color:#94a3b8}
.st{font-size:21px;color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
footer{margin-top:28px;padding:16px 28px;border-radius:20px}
#rl{font-size:26px;font-weight:700;color:#fbbf24;margin:0 16px}
#wave span{display:inline-block;width:6px;margin-left:6px;background:#d4af37;border-radius:3px;vertical-align:middle}
#rt{flex:1;min-width:0;font-size:24px;color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:0 16px}
#urgent{position:absolute;top:0;left:0;right:0;bottom:0;display:none;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:80px 120px;box-sizing:border-box;background-color:#06080c;background-image:radial-gradient(ellipse at center,rgba(244,63,94,0.18),rgba(6,8,12,0) 70%);z-index:10}
#ut{font-size:44px;font-weight:700;color:#fb7185;margin:24px 0}
#un{font-size:64px;font-weight:700}
#ux{margin:40px 0;max-width:1500px;font-family:Amiri,serif;font-size:72px;line-height:1.7;background:rgba(255,255,255,0.04);border:2px solid rgba(244,63,94,0.5);border-radius:32px;padding:40px 64px}
#ur{font-size:30px;color:#fbbf24}
#uf{font-size:26px;color:#94a3b8;margin-top:24px}
#rot{position:fixed;top:0;left:0;right:0;padding:10px;text-align:center;background:#fbbf24;color:#06080c;font:700 18px Cairo,Tahoma,sans-serif;z-index:9;display:none}
#snd{position:fixed;left:0;right:0;bottom:0;min-height:64px;margin:0;padding:14px 16px;padding-bottom:calc(14px + env(safe-area-inset-bottom));border:0;background:#fbbf24;color:#06080c;font:700 22px Cairo,Tahoma,sans-serif;text-align:center;display:none;z-index:20;-webkit-appearance:none;cursor:pointer}
#sw{position:fixed;bottom:calc(12px + env(safe-area-inset-bottom));left:12px;min-height:48px;min-width:48px;padding:8px 16px;border-radius:999px;border:2px solid #d4af37;background:rgba(6,8,12,.88);color:#f1f5f9;font:700 18px Cairo,Tahoma,sans-serif;display:none;z-index:20;-webkit-appearance:none;cursor:pointer}
#sw.off{border-color:#94a3b8;color:#94a3b8}
#lost{position:fixed;left:0;right:0;top:0;padding:12px 16px;background:#7f1d1d;color:#fff;font:700 18px Cairo,Tahoma,sans-serif;text-align:center;display:none;z-index:21}
#lost button{margin-right:12px;min-height:48px;padding:8px 20px;border-radius:999px;border:0;background:#fbbf24;color:#06080c;font:700 18px Cairo,Tahoma,sans-serif;-webkit-appearance:none;cursor:pointer}
${opts.big ? `.mx,.st{font-size:28px}.mn{font-size:30px}.quote{font-size:48px;max-height:82px;white-space:nowrap;text-overflow:ellipsis}#dtext{font-size:48px;line-height:1.7}#rt{font-size:28px}` : ''}
@media (prefers-reduced-motion: reduce){#wave span{animation:none}}
.phone,.phone body{height:auto;overflow:auto}
.phone #stage{position:static;width:auto;height:auto;min-height:100vh;padding:14px 14px 30px;transform:none;-webkit-transform:none}
.phone header{margin-bottom:12px;flex-wrap:wrap}.phone header svg,.phone #date,.phone header .pill+.pill{display:none}
.phone h1{font-size:26px;margin-left:10px}.phone #clock{font-size:26px}.phone .pill{font-size:14px;padding:3px 12px;margin-left:0}
.phone nav{overflow-x:auto;-webkit-overflow-scrolling:touch;margin-bottom:14px}
.phone nav button{flex:none;font-size:16px;min-height:44px;padding:6px 14px;margin-left:8px;border-radius:12px}.phone nav b{margin-right:6px}
.phone #rot{display:none!important}.phone #stage{padding-bottom:84px}.phone main{flex-direction:column}.phone #inbox{width:auto;padding:14px;order:2}.phone #center{margin:0 0 14px;order:1}.phone aside{width:auto;order:3;margin-top:14px}
.phone .scr{overflow:visible;padding-left:0}.phone .pane{padding:14px}.phone h2,.phone #sent h2{font-size:19px!important;margin-bottom:10px}
.phone .msg{padding:10px 12px;margin-bottom:8px;border-radius:12px}.phone .dot{width:10px;height:10px;margin:9px 0 0 10px}
.phone .mn{font-size:17px;word-wrap:break-word;min-width:0}.phone .mt{font-size:14px;margin-right:10px}.phone .mx,.phone .st{font-size:16px;white-space:normal;word-wrap:break-word}.phone .ms,.phone .sw{font-size:14px}
.phone #current,.phone #draft{padding:16px;margin-bottom:12px}.phone .sub,.phone .dt{font-size:16px}.phone .quote,.phone #dtext{font-size:22px;max-height:none;white-space:normal}.phone #dcode{font-size:18px}
.phone .how span{font-size:15px;padding:6px 12px;margin:0 0 8px 8px;white-space:normal}.phone #empty{font-size:20px;padding:24px}
.phone .stats{margin:-4px -4px 10px}.phone .stat{width:auto;flex:1 0 40%;margin:4px;padding:10px 14px}.phone .sv{font-size:28px}.phone .sl{font-size:14px}
.phone #sent{padding:14px}.phone footer{display:none}.phone .none{font-size:17px}
.phone #urgent{position:fixed;padding:20px}.phone #urgent svg{width:64px;height:64px}.phone #ut{font-size:22px;margin:10px 0}.phone #un{font-size:26px}.phone #ux{font-size:24px;padding:16px;margin:16px 0;max-width:100%;box-sizing:border-box;word-wrap:break-word}.phone #ur,.phone #uf{font-size:16px}
.phone #rot{position:static;padding:6px;font-size:14px;font-weight:600;background:none;color:#94a3b8}
.land main{flex-direction:row;flex-wrap:wrap;align-items:flex-start}.land #center{order:1;width:58%;flex:none;margin:0 0 14px 2%}.land #inbox{order:2;width:40%;flex:none}.land aside{order:3;width:100%;flex-direction:row;flex-wrap:wrap}.land aside>*{flex:1 1 300px}.land #current .quote,.land #dtext{font-size:20px}
.phone #map{padding:14px}.tree{margin:0 0 16px;border-right:3px solid;padding-right:14px}.tree b{display:block;font-size:18px}.tree span{display:block;font-size:16px;color:#f1f5f9;padding:4px 0;word-wrap:break-word}
/* CR-19: Light Golden Morning, on top of the dark design (html.light). */
html.light,html.light body{background:#fcfcfd}
html.light #stage{color:#0f172a}
html.light .glass{background:#fff;border-color:rgba(184,134,11,0.28);box-shadow:0 6px 18px rgba(15,23,42,0.06)}
html.light h1,html.light h2,html.light .dt{color:#b8860b}
html.light .pill{color:#92400e;border-color:rgba(184,134,11,0.4)}
html.light .ok{color:#0f766e;border-color:rgba(15,118,110,0.4)}
html.light #date,html.light .sl,html.light .mx,html.light .st,html.light #rt{color:#334155}
html.light .mt,html.light .ms,html.light .sub,html.light .none,html.light .sh,html.light #empty,html.light #uf{color:#475569}
html.light nav button{color:#0f172a;background:#fff;border-color:rgba(184,134,11,0.3)}
html.light nav button.on{background:#d4af37;color:#0f172a}
html.light .msg{background:#fff;border-color:rgba(15,23,42,0.08)}
html.light .msg.l3{background:#fdecec;border-color:#fca5a5}html.light .msg.l2{background:#fff8e6;border-color:rgba(184,134,11,0.35)}
html.light #draft{background:#fffdf5;border-color:#b8860b}
html.light .node{background:#fff}html.light .leaf{color:#0f172a}
html.light .tree span{color:#0f172a}
html.light #arch input{background:#fff;color:#0f172a}html.light #arch .chat{background:#fff;color:#0f172a}
html.light #arch button.ghost{color:#0f172a}html.light #arch .bub{background:#f1f5f9}html.light #arch .bub.o{background:#fff8e6}
html.light #urgent{background-color:#fff7f7}html.light #ux{background:#fff}html.light #un{color:#0f172a}
html.light .h1{color:#0f766e;border-color:rgba(15,118,110,0.45)}html.light .h3{color:#92400e}
html.light #tlist textarea{background:#fff!important;color:#0f172a!important}
html.light #s1{color:#b91c1c!important}html.light #s2{color:#92400e!important}html.light #s3{color:#0f766e!important}html.light #cname{color:#0f172a!important}html.light #rl,html.light .ms{color:#92400e}
nav .tool{margin-right:auto}
</style>
</head>
<body>
<div id="rot">📱↻ اقْلِبِ الهَاتِفَ بِالعَرْضِ لِشَاشَةٍ كَالتِّلْفَازِ</div>
<div id="stage">
  <header class="row">
    <div class="row">
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#d4af37" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="margin-left:20px"><path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.2A8.5 8.5 0 1 1 21 12z"></path></svg>
      <h1>المُسَاعِدُ الشَّخْصِيُّ</h1>
      <span id="conn" class="pill ok">● مُتَّصِلٌ</span>
      <span class="pill">الإِنْسَانُ أَوَّلًا</span>
    </div>
    <div class="row"><div id="date"></div><div id="clock">--:--</div></div>
  </header>
  <nav id="nav" aria-label="الأقسام">
    <button type="button" data-v="now">الآنَ</button>
    <button type="button" data-v="groups">المَجْمُوعَاتُ<b id="ng"></b></button>
    <button type="button" data-v="status">الحَالَاتُ<b id="ns"></b></button>
    <button type="button" data-v="map">الخَرِيطَةُ الذِّهْنِيَّةُ</button>
    <button type="button" data-v="tasks">📋 المَهَامُّ</button>
    <button type="button" data-v="arch">🔒 الأَرْشِيفُ</button>
    <button type="button" id="say" class="tool" aria-label="اقرئي هذا القسم بصوت عال">🔊 اقْرَئِي</button>
    <button type="button" id="theme" aria-label="الوضع الفاتح أو الداكن">☀️</button>
  </nav>
  <section id="groups" class="pane glass" aria-label="رسائل المجموعات"><h2>رَسَائِلُ المَجْمُوعَاتِ — لِلاطِّلَاعِ فَقَطْ</h2><div id="glist" class="scr" tabindex="0"></div></section>
  <section id="status" class="pane glass" aria-label="الحالات"><h2>الحَالَاتُ — لِلاطِّلَاعِ فَقَطْ</h2><div id="stlist" class="scr" tabindex="0"></div></section>
  <section id="map" class="pane glass" aria-label="خريطة ذهنية لما يحدث اليوم"></section>
  <section id="tasks" class="pane glass" aria-label="المهام">
    <h2>المَهَامُّ وَالرُّدُودُ الجَاهِزَةُ — انْسَخِ الرَّدَّ وَأَرْسِلْهُ أَنْتَ</h2>
    <p id="tmsg" class="none" style="padding:6px 0"></p>
    <div id="tlist" class="scr" tabindex="0"></div>
  </section>
  <section id="arch" class="pane glass" aria-label="الأرشيف">
    <h2 id="ah">الأَرْشِيفُ — آخِرُ ٧ أَيَّامٍ، لِلاطِّلَاعِ فَقَطْ</h2>
    <div id="alock" class="lockbox">
      <p id="aask" style="font-size:26px">اكْتُبِ الرَّقْمَ السِّرِّيَّ لِلْأَرْشِيفِ</p>
      <input id="apin" class="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off" aria-label="الرقم السري">
      <div><button type="button" id="ago" class="big">افْتَحْ</button><button type="button" id="ano" class="big ghost" hidden>رُجُوعٌ</button></div>
      <p id="aerr" class="err" role="alert"></p>
    </div>
    <div id="alist" hidden>
      <div class="bar"><input id="aq" type="search" placeholder="ابْحَثْ فِي آخِرِ ٧ أَيَّامٍ" aria-label="بحث"><button type="button" id="asearch" class="big">ابْحَثْ</button><button type="button" id="aclose" class="big ghost">🔒 أَقْفِلْ</button></div>
      <div id="achats" class="scr" tabindex="0"></div>
    </div>
    <div id="aconv" hidden>
      <div class="bar"><b id="aname" style="flex:1;font-size:28px"></b><button type="button" id="aback" class="big ghost">رُجُوعٌ وَإِقْفَالُ المُحَادَثَةِ</button></div>
      <div id="amsgs" class="scr" tabindex="0"></div>
    </div>
  </section>
  <main id="now">
    <section id="inbox" class="glass" aria-label="الرسائل الواردة"><h2>الرَّسَائِلُ الوَارِدَةُ</h2><div id="ilist" class="scr" tabindex="0"></div></section>
    <section id="center">
      <div id="current" class="glass">
        <div class="sub">رِسَالَةٌ مِنْ <b id="cname" style="color:#f1f5f9"></b></div>
        <p id="ctext" class="quote"></p>
      </div>
      <div id="draft">
        <div class="row dh"><span class="dt">الرَّدُّ المُقْتَرَحُ — بِانْتِظَارِ مُوَافَقَتِكَ</span><span id="dcode"></span></div>
        <p id="dtext"></p>
        <div class="row how"><span class="h1" id="hy"></span><span class="h2" id="hn"></span><span class="h3" id="he"></span></div>
      </div>
      <div id="empty" class="glass">لَا شَيْءَ يَنْتَظِرُ مُوَافَقَتَكَ الآنَ</div>
    </section>
    <aside>
      <div class="stats">
        <div class="stat glass"><div class="sv" id="s1" style="color:#fb7185">0</div><div class="sl">عَاجِلٌ اليَوْمَ</div></div>
        <div class="stat glass"><div class="sv" id="s2" style="color:#fbbf24">0</div><div class="sl">مُسَوَّدَاتٌ تَنْتَظِرُ</div></div>
        <div class="stat glass"><div class="sv" id="s3" style="color:#5eead4">0</div><div class="sl">رُدُودٌ أُرْسِلَتْ</div></div>
        <div class="stat glass"><div class="sv" id="s4">0</div><div class="sl">رَسَائِلُ اليَوْمِ</div></div>
      </div>
      <div id="sent" class="glass"><h2 style="font-size:28px">أُرْسِلَ مُؤَخَّرًا</h2><div id="slist" class="scr" tabindex="0"></div></div>
    </aside>
  </main>
  <footer class="row glass">
    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"></path><path d="M15.5 8.5a5 5 0 0 1 0 7"></path><path d="M18.5 5.5a9 9 0 0 1 0 13"></path></svg>
    <span id="rl">آخِرُ رِسَالَةٍ</span>
    <span id="wave" aria-hidden="true"></span>
    <span id="rt"></span>
    <span id="priv" class="pill off">وَضْعُ الخُصُوصِيَّةِ: مُطْفَأٌ</span>
  </footer>
  <div id="urgent" role="alert">
    <svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="#f43f5e" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg>
    <div id="ut">رِسَالَةٌ عَاجِلَةٌ</div>
    <div id="un"></div>
    <p id="ux"></p>
    <div id="ur"></div>
    <div id="uf">تَعُودُ الشَّاشَةُ إِلَى وَضْعِهَا بَعْدَ دَقِيقَةٍ — لَا يُرْسَلُ شَيْءٌ إِلَّا بِإِذْنِكَ.</div>
  </div>
</div>
<button id="snd" type="button">🔊 اِضْغَطْ هُنَا لِتَشْغِيلِ الصَّوْتِ</button>
<button id="sw" type="button" aria-pressed="true">🔊 الصَّوْتُ: يَعْمَلُ</button>
<div id="lost" role="alert">انْقَطَعَ الِاتِّصَالُ بِالمُسَاعِدِ <button id="retry" type="button">أَعِدِ المُحَاوَلَةَ</button></div>
<script>
(function () {
  var STATUS = { 'new': 'جَدِيدَةٌ', draft: 'رَدٌّ مُقْتَرَحٌ يَنْتَظِرُكَ', answered: 'أُجِيبَتْ', no_reply: 'لَا تَحْتَاجُ رَدًّا', spam_suspect: 'مُزْعِجَةٌ؟ تَنْتَظِرُ أَمْرَكَ' };
  var URG = { 'new': 'عَاجِلَةٌ — نُبِّهْتَ فَوْرًا' };
  var HOW = { draft: 'مُسَوَّدَةٌ وَافَقْتَ عَلَيْهَا', voice: 'بِصَوْتِ سَلْمَى', qa: 'جَوَابٌ مَحْفُوظٌ', clarify: 'اسْتِيضَاحٌ' };
  function ltr(s) { return '\u2066' + s + '\u2069'; }
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  var phone = false;
  function fit() {
    // Phones and small tablets get a flowing layout in both orientations:
    // one column standing up, two columns lying down. TVs and computers keep
    // the 1920×1080 board, scaled to fit.
    var w = window.innerWidth, h = window.innerHeight;
    var land = w > h;
    phone = Math.min(w, h) < 600 || (w < 900 && !land);
    document.documentElement.className = (phone ? (land ? 'phone land' : 'phone') : '') + (light ? ' light' : '');
    $('rot').style.display = 'none';
    if (phone) { $('stage').style.transform = $('stage').style.webkitTransform = 'none'; return; }
    var s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    var st = $('stage'), x = (window.innerWidth - 1920 * s) / 2, y = (window.innerHeight - 1080 * s) / 2;
    st.style.transform = st.style.webkitTransform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')';
  }
  function tick() {
    var d = new Date();
    $('clock').textContent = (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
    var t = '';
    try { t = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d); } catch (e) {
      try { t = d.toLocaleDateString('ar'); } catch (e2) { t = ''; }
    }
    $('date').textContent = t;
  }
  var wave = $('wave');
  var hs = [14, 26, 36, 22, 30, 40, 18, 28, 34, 16, 24, 38, 20, 32, 26, 14, 30, 22, 36, 18];
  for (var i = 0; i < hs.length; i++) { var b = el('span'); b.style.height = hs[i] + 'px'; wave.appendChild(b); }
  // Spoken notices: play each new clip once, in order. TV browsers need one
  // key press before they allow sound, hence the banner.
  // unlocked: the browser has allowed sound (one tap or key press);
  // muted: the owner switched Salma's voice off with the 🔊 button.
  var said = null, sayQ = [], playing = false, soundOn = false, unlocked = false, muted = false, au = document.createElement('audio');
  try { muted = localStorage.getItem('salma-muted') === '1'; } catch (e) {}
  document.body.appendChild(au);
  function sayNext() {
    if (playing || !soundOn || !sayQ.length) return;
    playing = true;
    au.src = 'say/' + sayQ.shift() + '.mp3';
    var p = au.play();
    if (p && p.then) p.then(null, function () { playing = false; soundOn = false; unlocked = false; showSound(); });
  }
  au.onended = au.onerror = function () { playing = false; sayNext(); };
  // Keep the screen on: Wake Lock where offered (https), else a muted looping
  // video, which phones treat like a playing video and do not dim.
  var awake = false, vid = null;
  function wake() { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(null, function () {}); } catch (e) {} }
  function keepAwake() {
    wake();
    if (!vid) {
      vid = document.createElement('video');
      vid.muted = true; vid.loop = true;
      vid.setAttribute('muted', ''); vid.setAttribute('playsinline', ''); vid.setAttribute('webkit-playsinline', '');
      vid.style.cssText = 'position:fixed;width:2px;height:2px;opacity:0.01;bottom:0;right:0;pointer-events:none';
      vid.src = 'keepawake.mp4';
      document.body.appendChild(vid);
    }
    var p = vid.play(); if (p && p.then) p.then(null, function () {});
    awake = true;
  }
  document.addEventListener('visibilitychange', function () { if (awake && !document.hidden) keepAwake(); }, false);
  var speakOn = true;
  function showSound() {
    $('snd').style.display = speakOn && !unlocked ? 'block' : 'none';
    var sw = $('sw');
    sw.style.display = speakOn && unlocked ? 'block' : 'none';
    sw.className = muted ? 'off' : '';
    sw.setAttribute('aria-pressed', muted ? 'false' : 'true');
    sw.textContent = muted ? '🔇 الصَّوْتُ: مُطْفَأٌ' : '🔊 الصَّوْتُ: يَعْمَلُ';
  }
  // The first tap plays a short test tone on the same audio element. iOS
  // Safari only lets an element play later if it first played inside a tap.
  function enableSound() {
    keepAwake();
    if (unlocked) return;
    unlocked = true; soundOn = !muted;
    if (!muted && !playing) {
      playing = true;
      au.src = 'beep.wav';
      var p = au.play();
      if (p && p.then) p.then(null, function () { playing = false; });
    }
    showSound(); sayNext();
  }
  document.addEventListener('keydown', enableSound, false);
  document.addEventListener('click', enableSound, false);
  document.addEventListener('touchend', enableSound, false);
  function toggleSound(e) {
    if (e) { if (e.stopPropagation) e.stopPropagation(); if (e.preventDefault) e.preventDefault(); }
    muted = !muted; soundOn = unlocked && !muted;
    try { localStorage.setItem('salma-muted', muted ? '1' : '0'); } catch (x) {}
    if (muted) { sayQ = []; try { au.pause(); } catch (x) {} playing = false; }
    showSound();
  }
  $('sw').addEventListener('click', toggleSound, false);
  $('sw').addEventListener('touchend', toggleSound, false);
  showSound();
  function hear(s) {
    speakOn = !!s.speak; showSound();
    if (!s.speak) { sayQ = []; return; }
    var ids = s.say || [], i, from = 0;
    if (said === null) { said = ids.length ? ids[ids.length - 1] : ''; return; } // do not replay old clips on load
    for (i = 0; i < ids.length; i++) if (ids[i] === said) from = i + 1;
    if (!muted) for (i = from; i < ids.length; i++) sayQ.push(ids[i]);
    if (ids.length) said = ids[ids.length - 1];
    sayNext();
  }
  // Lists redraw only when something changed, and keep the reader's place:
  // at the top new rows show; further down the same rows stay in view.
  function redraw(box, fill) {
    var top = box.scrollTop, h = box.scrollHeight;
    clear(box); fill(box);
    if (!box.firstChild) box.appendChild(el('div', 'none', 'لَا شَيْءَ بَعْدُ'));
    box.scrollTop = top > 4 ? top + (box.scrollHeight - h) : 0;
  }
  function line(box, m, sub) {
    var row = el('div', 'msg'), body = el('div', 'mb'), head = el('div', 'mh');
    head.appendChild(el('span', 'mn', m.name)); head.appendChild(el('span', 'mt', m.time));
    body.appendChild(head);
    if (sub) body.appendChild(el('div', 'ms', sub));
    body.appendChild(el('div', 'mx', m.text));
    row.appendChild(body); box.appendChild(row);
  }
  var VIEWS = ['now', 'groups', 'status', 'map', 'tasks', 'arch'], view = 'now', last = null, seen = -1;
  // CR-19: light/dark (remembered; follows the device the first time) and read-aloud.
  var light = false;
  try { var tv0 = localStorage.getItem('salma-theme'); light = tv0 ? tv0 === 'light' : !!(window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches); } catch (e) {}
  function applyTheme() {
    var c = document.documentElement.className.replace(/\s*\blight\b/g, '');
    document.documentElement.className = c + (light ? ' light' : '');
    $('theme').textContent = light ? '🌙' : '☀️';
  }
  applyTheme();
  $('theme').onclick = function () { light = !light; try { localStorage.setItem('salma-theme', light ? 'light' : 'dark'); } catch (e) {} applyTheme(); };
  if (window.speechSynthesis) { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = function () { speechSynthesis.getVoices(); }; }
  function arVoice() { var vs = window.speechSynthesis ? speechSynthesis.getVoices() : [], i; for (i = 0; i < vs.length; i++) if (/salma/i.test(vs[i].name)) return vs[i]; for (i = 0; i < vs.length; i++) if (/^ar/i.test(vs[i].lang)) return vs[i]; return null; }
  $('say').onclick = function () {
    if (!window.speechSynthesis || !arVoice()) { $('say').textContent = '🔇 لَا صَوْتَ عَرَبِيًّا هُنَا'; $('say').title = 'لَا يُوجَدُ صَوْتٌ عَرَبِيٌّ فِي هَذَا المُتَصَفِّحِ. افْتَحِ اللَّوْحَةَ مِنْ أَيْقُونَةِ سَلْمَى، أَوْ أَضِفْ صَوْتًا عَرَبِيًّا: إِعْدَادَاتُ وِينْدُوز ← الوَقْتُ وَاللُّغَةُ ← الكَلَامُ.'; return; }
    if (speechSynthesis.speaking) { speechSynthesis.cancel(); return; }
    var box = view === 'now' ? document.querySelector('main') : $(view);
    var t = box ? box.innerText : '';
    if (last && last.privacy) t = 'وَضْعُ الخُصُوصِيَّةِ مُشْتَغِلٌ.';
    var u = new SpeechSynthesisUtterance(t.replace(/[🔒📋🔊☀️🌙✓⏳❓⚡]/g, ' ').slice(0, 3000)); u.lang = 'ar-EG'; var v = arVoice(); if (v) u.voice = v; u.rate = 0.9; speechSynthesis.speak(u);
  };
  function show(v) {
    if (view === 'arch' && v !== 'arch') archLock('');
    view = v;
    for (var i = 0; i < VIEWS.length; i++) $(VIEWS[i]).style.display = VIEWS[i] === v ? 'flex' : 'none';
    var bs = $('nav').getElementsByTagName('button');
    for (var j = 0; j < bs.length; j++) if (bs[j].getAttribute('data-v')) bs[j].className = bs[j].getAttribute('data-v') === v ? 'on' : '';
    if (v === 'map' && last) drawMap(last);
    if (v === 'tasks') loadTasks();
  }
  // B6 without the Web Store: the same tasks feed as the Chrome extension.
  // Copy a reply and paste it in WhatsApp Web yourself; nothing is sent here.
  function copyText(ta, btn) {
    ta.focus(); ta.select();
    var ok = false;
    try { if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(ta.value); ok = true; } } catch (e) {}
    if (!ok) { try { ok = document.execCommand('copy'); } catch (e2) {} }
    btn.textContent = ok ? 'نُسِخَ ✓' : 'حُدِّدَ النَّصُّ: انْسَخْهُ';
  }
  function taskCard(box, head, sub, lines, reply) {
    var c = el('div', 'msg'), b = el('div', 'mb');
    b.appendChild(el('div', 'mh', head)); if (sub) b.appendChild(el('div', 'ms', sub));
    for (var i = 0; i < lines.length; i++) b.appendChild(el('div', 'mx', lines[i]));
    if (reply) {
      var ta = el('textarea'); ta.value = reply; ta.rows = 5; ta.setAttribute('dir', 'rtl');
      ta.style.cssText = 'width:100%;box-sizing:border-box;margin-top:8px;background:#0d1117;color:#f1f5f9;border:1px solid rgba(212,175,55,.4);border-radius:10px;padding:8px;font:inherit';
      var btn = el('button', '', 'انْسَخِ الرَّدَّ'); btn.type = 'button';
      btn.style.cssText = 'margin-top:6px;min-height:44px;padding:4px 18px;border:0;border-radius:10px;background:#d4af37;color:#06080c;font-weight:700;cursor:pointer';
      btn.onclick = function () { copyText(ta, btn); };
      b.appendChild(ta); b.appendChild(btn);
    }
    c.appendChild(b); box.appendChild(c);
  }
  function loadTasks() {
    var x = new XMLHttpRequest();
    x.open('GET', 'ext/tasks?_=' + Date.now(), true);
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      var box = $('tlist'); clear(box); $('tmsg').textContent = '';
      if (x.status === 404) { $('tmsg').textContent = 'مُوَضِّحُ المَهَامِّ غَيْرُ مُشْتَغِلٍ.'; return; }
      if (x.status === 403) { $('tmsg').textContent = 'وَضْعُ الخُصُوصِيَّةِ مُشْتَغِلٌ.'; return; }
      if (x.status !== 200) { $('tmsg').textContent = 'تَعَذَّرَ جَلْبُ المَهَامِّ.'; return; }
      var f = {}; try { f = JSON.parse(x.responseText); } catch (e) {}
      var acks = f.acks || [], tasks = f.tasks || [], i, j;
      for (i = 0; i < acks.length; i++) taskCard(box, '⚡ رَدٌّ سَرِيعٌ', (acks[i].chat.names[0] || ''), [], acks[i].text);
      for (i = 0; i < tasks.length; i++) {
        var t = tasks[i], lines = [];
        for (j = 0; j < t.fields.length; j++) lines.push(t.fields[j].label + ': ' + t.fields[j].value);
        if (t.missing.length) lines.push('❓ يَنْقُصُ: ' + t.missing.join('، '));
        if (t.status === 'confirming') lines.push('⏳ يَنْتَظِرُ تَأْكِيدَهُ');
        taskCard(box, '📋 ' + (t.title || 'مُهِمَّةٌ'), (t.from ? t.from + ' · ' : '') + (t.chat.names[0] || ''), lines, t.reply ? t.reply.text : '');
      }
      if (!box.firstChild) box.appendChild(el('div', 'none', 'لَا مَهَامَّ مَفْتُوحَةً الآنَ ✨'));
    };
    x.send();
  }
  // Remote control and keyboard: left/right change the section, up/down scroll.
  function mainList() { return view === 'groups' ? $('glist') : view === 'status' ? $('stlist') : view === 'now' ? $('ilist') : null; }
  document.onkeydown = function (e) {
    var k = e.keyCode, at = 0, f = document.activeElement;
    if (f && f.tagName === 'INPUT') { if (k === 13) { if (f.id === 'aq') $('asearch').onclick(); else $('ago').onclick(); return false; } archTouch(); return true; }
    if (view === 'arch') archTouch();
    for (var i = 0; i < VIEWS.length; i++) if (VIEWS[i] === view) at = i;
    if (k === 37) { show(VIEWS[(at + 1) % VIEWS.length]); return false; }
    if (k === 39) { show(VIEWS[(at + VIEWS.length - 1) % VIEWS.length]); return false; }
    if (k === 38 || k === 40) {
      var a = document.activeElement, b = a && /scr/.test(a.className || '') && a.offsetParent ? a : mainList();
      if (b) { b.scrollTop += k === 40 ? 160 : -160; return false; }
    }
  };
  (function () {
    var bs = $('nav').getElementsByTagName('button');
    for (var i = 0; i < bs.length; i++) if (bs[i].getAttribute('data-v')) bs[i].onclick = function () { show(this.getAttribute('data-v')); };
  })();
  // ---- CR-14 archive: PIN to open, PIN again for each conversation, locks after 2 idle minutes.
  var aT = '', aWant = -1, aIdle = null, aNames = [];
  // The archive ticket and PIN travel in headers, never in the URL.
  function aget(path, done, pin) {
    var x = new XMLHttpRequest();
    x.open('GET', 'archive/' + path + (path.indexOf('?') < 0 ? '?' : '&') + '_=' + Date.now(), true);
    if (aT) x.setRequestHeader('X-Salma-Archive', aT);
    if (pin) x.setRequestHeader('X-Salma-Pin', pin);
    x.onreadystatechange = function () { if (x.readyState !== 4) return; var j = {}; try { j = JSON.parse(x.responseText || '{}'); } catch (e) {} done(x.status, j); };
    x.send();
  }
  function aShow(part) { $('alock').hidden = part !== 'lock'; $('alist').hidden = part !== 'list'; $('aconv').hidden = part !== 'conv'; }
  function aErr(st, j) {
    if (st === 429) return 'مُحَاوَلَاتٌ خَاطِئَةٌ كَثِيرَةٌ. انْتَظِرْ ' + (j.minutes || 15) + ' دَقِيقَةً.';
    if (st === 403) return 'وَضْعُ الخُصُوصِيَّةِ مُشْتَغِلٌ: الأَرْشِيفُ مُقْفَلٌ.';
    if (j.error === 'pin') return 'الرَّقْمُ السِّرِّيُّ غَيْرُ صَحِيحٍ.';
    if (j.error === 'expired') return 'أُقْفِلَ الأَرْشِيفُ. افْتَحْهُ مِنْ جَدِيدٍ.';
    return 'تَعَذَّرَ الوُصُولُ إِلَى الأَرْشِيفِ.';
  }
  function archTouch() { if (!aT) return; clearTimeout(aIdle); aIdle = setTimeout(function () { archLock('أُقْفِلَ الأَرْشِيفُ بَعْدَ دَقِيقَتَيْنِ بِلَا لَمْسٍ.'); }, 120000); }
  function archLock(msg) {
    if (aT) aget('close', function () {});
    aT = ''; aWant = -1; aNames = []; clearTimeout(aIdle);
    clear($('achats')); clear($('amsgs')); $('aname').textContent = ''; $('aq').value = '';
    $('aask').textContent = 'اكْتُبِ الرَّقْمَ السِّرِّيَّ لِلْأَرْشِيفِ'; $('ano').hidden = true;
    $('apin').value = ''; $('aerr').textContent = msg || ''; aShow('lock');
  }
  function chatRow(box, c, i, title, sub) {
    var b = el('button', 'chat'); b.type = 'button';
    b.appendChild(el('span', '', title)); b.appendChild(el('small', '', sub));
    b.onclick = function () { aWant = i; aNames[i] = c; $('aask').textContent = 'اكْتُبِ الرَّقْمَ السِّرِّيَّ لِفَتْحِ مُحَادَثَةِ ' + c; $('ano').hidden = false; $('apin').value = ''; $('aerr').textContent = ''; aShow('lock'); $('apin').focus(); archTouch(); };
    box.appendChild(b);
  }
  function aChats(list) {
    var box = $('achats'); clear(box);
    if (!list.length) box.appendChild(el('div', 'none', 'لَا مُحَادَثَاتِ فِي آخِرِ ٧ أَيَّامٍ'));
    for (var i = 0; i < list.length; i++) { var c = list[i]; chatRow(box, c.name, c.i, (c.group ? '👥 ' : '') + c.name + ' · ' + c.when, (c.out ? 'أَنْتَ: ' : '') + (c.text || '—')); }
  }
  $('ago').onclick = function () {
    var p = $('apin').value; $('apin').value = '';
    if (!/^[0-9]{6}$/.test(p)) { $('aerr').textContent = 'اكْتُبْ سِتَّةَ أَرْقَامٍ.'; return; }
    $('aerr').textContent = '';
    if (aWant < 0) {
      aT = ''; aget('open', function (st, j) {
        if (st !== 200) { $('aerr').textContent = aErr(st, j); return; }
        aT = j.t; aChats(j.chats); aShow('list'); archTouch();
      }, p);
    } else {
      aget('chat?i=' + aWant, function (st, j) {
        if (st !== 200) { if (j.error === 'expired') archLock(aErr(st, j)); else $('aerr').textContent = aErr(st, j); return; }
        $('aname').textContent = j.name || aNames[aWant] || '';
        var box = $('amsgs'); clear(box);
        for (var i = 0; i < j.msgs.length; i++) { var m = j.msgs[i], d = el('div', 'bub' + (m.out ? ' o' : '')); d.appendChild(el('i', '', m.who + ' · ' + m.when)); d.appendChild(document.createTextNode(m.text)); box.appendChild(d); }
        if (!j.msgs.length) box.appendChild(el('div', 'none', 'لَا رَسَائِلَ مَقْرُوءَةً'));
        aShow('conv'); box.scrollTop = box.scrollHeight; archTouch();
      }, p);
    }
  };
  $('ano').onclick = function () { aWant = -1; $('ano').hidden = true; aShow('list'); archTouch(); };
  // Closing a conversation clears it: the next one needs the PIN again.
  $('aback').onclick = function () {
    clear($('amsgs')); $('aname').textContent = ''; aWant = -1;
    aget('list', function (st, j) { if (st !== 200) return archLock(aErr(st, j)); aChats(j.chats); aShow('list'); archTouch(); });
  };
  $('aclose').onclick = function () { archLock(''); };
  $('asearch').onclick = function () {
    var q = $('aq').value.replace(/^\s+|\s+$/g, ''); archTouch();
    if (!q) { $('aback').onclick(); return; }
    aget('search?q=' + encodeURIComponent(q), function (st, j) {
      if (st !== 200) return archLock(aErr(st, j));
      var box = $('achats'); clear(box);
      if (!j.results.length) box.appendChild(el('div', 'none', 'لَا نَتَائِجَ فِي آخِرِ ٧ أَيَّامٍ'));
      for (var i = 0; i < j.results.length; i++) { var r = j.results[i]; chatRow(box, r.chat, r.i, r.chat + ' · ' + r.when, (r.out ? 'أَنْتَ: ' : r.who + ': ') + r.text); }
    });
  };
  var NS = 'http:' + '//www.w3.org/2000/svg';
  function drawMap(s) {
    var box = $('map'), W = box.clientWidth, H = box.clientHeight; clear(box);
    var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', W); svg.setAttribute('height', H); if (!phone) box.appendChild(svg);
    function link(x1, y1, x2, y2, c, w) {
      var p = document.createElementNS(NS, 'path'), mx = (x1 + x2) / 2;
      p.setAttribute('d', 'M' + x1 + ' ' + y1 + ' C' + mx + ' ' + y1 + ' ' + mx + ' ' + y2 + ' ' + x2 + ' ' + y2);
      p.setAttribute('stroke', c); p.setAttribute('stroke-width', w); p.setAttribute('fill', 'none'); p.setAttribute('opacity', '0.7'); svg.appendChild(p);
    }
    function node(cls, text, x, y, w, h, c) {
      var n = el('div', 'node ' + cls, text); n.style.left = (x - w / 2) + 'px'; n.style.top = (y - h / 2) + 'px'; n.style.width = w + 'px';
      if (c) { n.style.borderColor = c; if (cls === 'hub') n.style.color = c; } box.appendChild(n);
    }
    var sentBy = [], at = {};
    for (var q = 0; q < s.sent.length; q++) { var nm = s.sent[q].name; if (at[' ' + nm] == null) { at[' ' + nm] = sentBy.length; sentBy.push({ name: nm, count: 0, level: 1 }); } sentBy[at[' ' + nm]].count++; }
    var wait = s.draft ? [{ name: s.draft.name + ' · ' + s.draft.code, count: 0, level: 2 }] : [];
    if (s.pendingDrafts > 1) wait.push({ name: 'وَغَيْرُهَا', count: s.pendingDrafts - 1, level: 1 });
    var right = [{ t: 'الأَفْرَادُ', n: s.stats.today, a: s.map.people, c: '#5eead4' }, { t: 'تَنْتَظِرُ مُوَافَقَتَكَ', n: s.pendingDrafts, a: wait, c: '#fbbf24' }, { t: 'أُرْسِلَ مُؤَخَّرًا', n: s.sent.length, a: sentBy.slice(0, 4), c: '#93c5fd' }];
    var left = [{ t: 'المَجْمُوعَاتُ', n: s.totals.groups, a: s.map.groups, c: '#c4b5fd' }, { t: 'الحَالَاتُ', n: s.totals.statuses, a: s.map.statuses, c: '#f9a8d4' }];
    function side(list, dir) {
      var slots = 0, i, j;
      for (i = 0; i < list.length; i++) slots += Math.max(1, list[i].a.length) + 0.6;
      var step = Math.min(66, (H - 40) / slots), y = (H - slots * step) / 2;
      for (i = 0; i < list.length; i++) {
        var b = list[i], n = Math.max(1, b.a.length), cy = y + (n + 0.6) * step / 2, hx = W / 2 + dir * 420, lx = W / 2 + dir * 740;
        link(W / 2 + dir * 150, H / 2, hx - dir * 150, cy, b.c, 4);
        for (j = 0; j < b.a.length; j++) {
          var f = b.a[j], ly = y + (j + 0.8) * step, c = f.level === 3 ? '#f43f5e' : b.c;
          link(hx + dir * 150, cy, lx - dir * 145, ly, c, 2);
          node('leaf', f.name + (f.count > 1 ? ' (' + f.count + ')' : ''), lx, ly, 290, 48, c);
        }
        node('hub', b.t + ' · ' + b.n, hx, cy, 300, 64, b.c);
        y += (n + 0.6) * step;
      }
    }
    if (phone) {
      var all = right.concat(left);
      for (var g = 0; g < all.length; g++) {
        var t = el('div', 'tree'); t.style.borderColor = t.style.color = all[g].c; t.appendChild(el('b', null, all[g].t + ' · ' + all[g].n));
        for (var z = 0; z < all[g].a.length; z++) t.appendChild(el('span', null, all[g].a[z].name + (all[g].a[z].count > 1 ? ' (' + all[g].a[z].count + ')' : '')));
        box.appendChild(t);
      }
      return;
    }
    if (!W || !H) return;
    side(right, 1); side(left, -1);
    node('core', 'مَا يَحْدُثُ اليَوْمَ', W / 2, H / 2, 300, 100);
  }
  function render(s) {
    last = s;
    if (s.version !== seen) { seen = s.version; lists(s); if (view === 'map') drawMap(s); }
    panel(s);
    hear(s);
  }
  function lists(s) {
    redraw($('ilist'), function (il) {
    for (var i = 0; i < s.inbox.length; i++) {
      var m = s.inbox[i], row = el('div', 'msg l' + m.level), body = el('div', 'mb'), head = el('div', 'mh');
      row.appendChild(el('span', 'dot'));
      head.appendChild(el('span', 'mn', m.name)); head.appendChild(el('span', 'mt', m.time));
      body.appendChild(head); body.appendChild(el('div', 'mx', m.text));
      body.appendChild(el('div', 'ms', (m.level === 3 && URG[m.status]) || STATUS[m.status] || ''));
      row.appendChild(body); il.appendChild(row);
    }
    });
    redraw($('glist'), function (b) { for (var i = 0; i < s.groups.length; i++) line(b, s.groups[i], s.groups[i].who); });
    redraw($('stlist'), function (b) { for (var i = 0; i < s.statuses.length; i++) line(b, s.statuses[i], ''); });
    $('ng').textContent = s.totals.groups || ''; $('ns').textContent = s.totals.statuses || '';
    redraw($('slist'), function (sl) {
    for (var j = 0; j < s.sent.length; j++) {
      var r = s.sent[j], sr = el('div', 'sr'), w = el('div', 'sw');
      w.appendChild(el('b', null, r.name)); w.appendChild(el('span', 'sh', ' · ' + (HOW[r.how] || '') + ' · ' + r.time));
      sr.appendChild(w); sr.appendChild(el('div', 'st', r.text)); sl.appendChild(sr);
    }
    });
  }
  function panel(s) {
    var d = s.draft;
    $('draft').style.display = d ? 'flex' : 'none';
    $('current').style.display = d ? 'block' : 'none';
    $('empty').style.display = d ? 'none' : 'flex';
    if (d) {
      $('cname').textContent = d.name; $('ctext').textContent = d.inbound;
      $('dcode').textContent = d.code; $('dtext').textContent = d.text;
      $('hy').textContent = 'إِرْسَالٌ: «نعم ' + ltr(d.code) + '» أَوْ إِعْجَابٌ';
      $('hn').textContent = 'رَفْضٌ: «لا ' + ltr(d.code) + '»';
      $('he').textContent = 'تَعْدِيلٌ: «تعديل ' + ltr(d.code) + ': …»';
    }
    $('s1').textContent = s.stats.urgent; $('s2').textContent = s.stats.drafts;
    $('s3').textContent = s.stats.answered; $('s4').textContent = s.stats.today;
    if (s.reading) { $('rl').textContent = 'سَلْمَى تَقْرَأُ الآنَ'; $('rt').textContent = s.reading.text; wave.style.visibility = 'visible'; }
    else { $('rl').textContent = 'آخِرُ رِسَالَةٍ'; $('rt').textContent = s.inbox.length ? s.inbox[0].name + ': ' + s.inbox[0].text : ''; wave.style.visibility = 'hidden'; }
    if (s.privacy && aT) archLock('وَضْعُ الخُصُوصِيَّةِ مُشْتَغِلٌ: الأَرْشِيفُ مُقْفَلٌ.');
    $('priv').textContent = 'وَضْعُ الخُصُوصِيَّةِ: ' + (s.privacy ? 'مُشْتَغِلٌ' : 'مُطْفَأٌ');
    $('priv').className = 'pill ' + (s.privacy ? '' : 'off');
    var u = s.urgent;
    $('urgent').style.display = u ? 'flex' : 'none';
    if (u) {
      $('un').textContent = 'مِنْ ' + u.name + ' · ' + u.time; $('ux').textContent = u.text;
      $('ur').textContent = u.reasons.length ? 'سَبَبُ العَجَلَةِ: ' + u.reasons.join('، ') : '';
    }
  }
  var fails = 0, pollTimer = null;
  function poll() {
    if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
    var x = new XMLHttpRequest();
    x.open('GET', 'state?t=' + Date.now(), true);
    x.timeout = 8000;
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      if (x.status === 200) {
        fails = 0; $('lost').style.display = 'none'; $('conn').className = 'pill ok'; $('conn').textContent = '● مُتَّصِلٌ';
        try { render(JSON.parse(x.responseText)); } catch (e) {}
      } else {
        fails++;
        if (fails > 2) { $('lost').style.display = 'block'; $('conn').className = 'pill off'; $('conn').textContent = '○ غَيْرُ مُتَّصِلٍ'; }
      }
      pollTimer = setTimeout(poll, fails ? 6000 : 3000);
    };
    x.send();
  }
  function retry(e) { if (e && e.stopPropagation) e.stopPropagation(); $('retry').textContent = 'نُحَاوِلُ…'; poll(); setTimeout(function () { $('retry').textContent = 'أَعِدِ المُحَاوَلَةَ'; }, 3000); }
  $('retry').addEventListener('click', retry, false);
  window.onresize = function () { fit(); if (view === 'map' && last) drawMap(last); };
  window.addEventListener('orientationchange', function () { setTimeout(window.onresize, 250); }, false);
  show('now'); fit(); tick(); setInterval(tick, 15000); poll();
})();
</script>
</body>
</html>`
}

// ---------------------------------------------------------------------------
// PIN page: a TV with no keyboard opens the short address and types six
// digits with the remote (number keys, or arrows and OK on the keypad).
// ES5 only, like the screen itself.
// ---------------------------------------------------------------------------

export function pinPage(opts: { bad?: boolean; locked?: boolean } = {}): string {
  const msg = opts.locked
    ? 'مُحَاوَلَاتٌ كَثِيرَةٌ. انْتَظِرْ عَشْرَ دَقَائِقَ.'
    : opts.bad ? 'الرَّمْزُ غَيْرُ صَحِيحٍ، أَعِدِ المُحَاوَلَةَ.' : 'اكْتُبِ الرَّمْزَ المَعْرُوضَ فِي لَوْحَةِ التَّحَكُّمِ عَلَى الحَاسُوبِ.'
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓']
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>شَاشَةُ سَلْمَى</title>
<style>
html,body{margin:0;height:100%;background:#06080c;color:#f1f5f9;font-family:"Noto Naskh Arabic",Tahoma,sans-serif}
.w{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100%;padding:2vh 0}
h1{color:#fbbf24;font-size:5vh;margin:0 0 1vh}
p{font-size:3vh;margin:0 0 3vh;color:${opts.bad || opts.locked ? '#f43f5e' : '#94a3b8'}}
#d{direction:ltr;font-family:Consolas,monospace;font-size:9vh;letter-spacing:2vh;color:#fbbf24;min-height:11vh;margin-bottom:3vh}
.k{display:table;direction:ltr}
.r{display:table-row}
button{display:table-cell;width:16vh;height:11vh;margin:1vh;font-size:6vh;background:rgba(255,255,255,.06);color:#f1f5f9;border:.4vh solid rgba(212,175,55,.3);border-radius:2vh}
button:focus{outline:none;border-color:#fbbf24;background:rgba(212,175,55,.3)}
@media (orientation:portrait){h1{font-size:8vw}p{font-size:4.6vw;padding:0 5vw;text-align:center}#d{font-size:14vw;letter-spacing:2vw;min-height:18vw}button{width:26vw;height:16vw;margin:1.5vw;font-size:8vw}}
</style></head><body><div class="w">
<h1>شَاشَةُ سَلْمَى</h1><p>${msg}</p>
<div id="d">______</div>
<div class="k">${[0, 3, 6, 9].map((r) => `<div class="r">${keys.slice(r, r + 3).map((k) => `<button data-k="${k}">${k}</button>`).join('')}</div>`).join('')}</div>
</div>
<script>
(function () {
  var v = '', b = document.getElementsByTagName('button'), i;
  function show() { var s = v; while (s.length < 6) s += '_'; document.getElementById('d').innerHTML = s; }
  function go() {
    if (v.length !== 6) return;
    var x = new XMLHttpRequest(), p = v; v = ''; show();
    x.open('GET', '/pin', true); x.setRequestHeader('X-Salma-Pin', p);
    x.onreadystatechange = function () { if (x.readyState !== 4) return; location.href = x.status === 204 ? '/tv/' : x.status === 429 ? '/?locked=1' : '/?bad=1'; };
    x.send();
  }
  function press(k) {
    if (k === '⌫') v = v.slice(0, -1);
    else if (k === '✓') go();
    else if (v.length < 6) { v += k; show(); if (v.length === 6) go(); }
    show();
  }
  for (i = 0; i < b.length; i++) b[i].onclick = function () { press(this.getAttribute('data-k')); };
  document.onkeydown = function (e) {
    var c = e.keyCode;
    if (c >= 48 && c <= 57) { press(String(c - 48)); e.preventDefault(); }
    else if (c >= 96 && c <= 105) { press(String(c - 96)); e.preventDefault(); }
    else if (c === 8 || c === 10009 || c === 461) { if (v) { press('⌫'); e.preventDefault(); } }
    else if (c >= 37 && c <= 40) {
      var a = document.activeElement, n = 0;
      for (i = 0; i < b.length; i++) if (b[i] === a) n = i;
      var dx = c === 37 ? -1 : c === 39 ? 1 : 0, dy = c === 38 ? -3 : c === 40 ? 3 : 0;
      var m = n + dx + dy; if (m >= 0 && m < b.length) b[m].focus();
      e.preventDefault();
    }
  };
  b[0].focus(); show();
})();
</script></body></html>`
}

// ---------------------------------------------------------------------------
// Server: GET only, token required, nothing the TV sends changes anything.
// ---------------------------------------------------------------------------

export interface TvServerOptions {
  port: number
  host?: string
  token: string
  /** Six-digit PIN for the short address; without it only the full link works. */
  pin?: string
  snapshot: () => TvSnapshot
  /** Which client addresses may connect; default isHomeAddress (tests override). */
  allowAddress?: (addr: string | undefined) => boolean
  /** Spoken-notice clips by id (TvFeed.speech.get). */
  audio?: (id: string) => Buffer | null
  log?: (s: string) => void
  /** CR-14: the archive tab (last 7 days), behind the archive PIN. */
  archive?: { view: ArchiveView; lock: ArchiveLock; privacy: () => boolean; tz?: string }
  /**
   * CR-20: the installable app. `key` is the app key (never the TV key);
   * `act` does the work in server.ts through the normal draft path.
   */
  app?: { key: () => string; feed: () => AppFeed | null; act: (a: AppAction, code: string) => Promise<{ ok: boolean; message: string }>; trustedProxy?: string[] }
  /** B6: the Chrome extension's read-only feed of open tasks and their prepared replies. */
  extTasks?: () => ExtFeed | null
}

export interface ExtTask {
  id: number
  /** Names the chat may carry in WhatsApp Web's header (saved name, group subject, push name). */
  chat: { names: string[]; group: boolean }
  from: string
  title: string
  fields: Array<{ label: string; value: string }>
  missing: string[]
  status: 'asking' | 'confirming'
  reply: { code: string; text: string; step: string } | null
}
export interface ExtFeed { tasks: ExtTask[]; acks: Array<{ code: string; text: string; chat: { names: string[]; group: boolean } }>; privacy: boolean; at: string }

const SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; connect-src 'self'; img-src 'self'; media-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
}

/**
 * The screen is for the home network only: loopback, private (RFC 1918),
 * link-local and IPv6 unique-local addresses. A computer on public Wi-Fi
 * (café, hotel) never shows the screen or the PIN page to strangers.
 */
export function isHomeAddress(addr: string | undefined): boolean {
  if (!addr) return false
  let a = addr.toLowerCase()
  if (a.startsWith('::ffff:')) a = a.slice(7)
  if (a === '::1') return true
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(a)
  if (v4) {
    const [x, y] = [Number(v4[1]), Number(v4[2])]
    return x === 127 || x === 10 || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168) || (x === 169 && y === 254)
  }
  return /^f[cd][0-9a-f]{2}:/.test(a) || /^fe[89ab][0-9a-f]:/.test(a)
}

const PIN_MAX_FAILS = 5
const PIN_WINDOW_MS = 10 * 60_000

export function tvHandler(opts: Omit<TvServerOptions, 'port' | 'host'>): http.RequestListener {
  let fails: number[] = [] // wrong PIN times, shared by every client: 5 per 10 minutes
  const challenges = new AppChallenges()
  const html = (res: http.ServerResponse, code: number, body: string, head = false) => {
    res.writeHead(code, { ...SECURITY_HEADERS, 'Content-Type': 'text/html; charset=utf-8' }); res.end(head ? undefined : body)
  }
  return (req, res) => {
    if (!(opts.allowAddress ?? isHomeAddress)(req.socket.remoteAddress)) {
      opts.log?.(`tv: refused a request from outside the home network (${req.socket.remoteAddress})`)
      res.writeHead(403, SECURITY_HEADERS); res.end(); return
    }
    const url = new URL(req.url ?? '/', 'http://tv.local')
    const appAct = url.pathname === '/tv/app/act' && req.method === 'POST'
    if (req.method !== 'GET' && req.method !== 'HEAD' && !appAct) {
      res.writeHead(405, { ...SECURITY_HEADERS, Allow: 'GET' }); res.end(); return
    }
    // CR-20: the install files hold no data; Android fetches them without cookies.
    if (opts.app && /^\/tv\/app\/(manifest\.json|sw\.js|icon-(192|512)\.png)$/.test(url.pathname)) return appRoute(opts, url, req, res, challenges)
    // Through B5, Caddy adds the screen key as a header after the sign-in gate.
    const hk = req.headers['x-salma-tv-key']
    // Security fix: the key is never accepted in a sub-resource URL. A link
    // with ?k= (the panel QR) is exchanged once for an HttpOnly cookie and
    // the browser is sent to the same page without it.
    const isApp = url.pathname === '/tv/app' || url.pathname === '/tv/app/'
    const isPage = url.pathname === '/' || url.pathname === '/tv' || url.pathname === '/tv/' || isApp
    if (isPage && url.searchParams.has('k')) {
      if (tokenOk(url.searchParams.get('k'), opts.token)) {
        const big = url.searchParams.get('big') === '1' ? '?big=1' : ''
        res.writeHead(302, { ...SECURITY_HEADERS, 'Set-Cookie': screenCookie(opts.token, req), Location: isApp ? '/tv/app/' : `/tv/${big}` })
        res.end(); return
      }
      res.writeHead(403, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' }); res.end('رابط الشاشة غير صحيح'); return
    }
    const authed = tokenOk(cookieToken(req.headers.cookie), opts.token) || (typeof hk === 'string' && tokenOk(hk, opts.token))
    if (!authed) {
      const pin = opts.pin && /^\d{6}$/.test(opts.pin) ? opts.pin : ''
      const now = Date.now()
      fails = fails.filter((t) => now - t < PIN_WINDOW_MS)
      const locked = fails.length >= PIN_MAX_FAILS
      if (pin && url.pathname === '/pin') {
        // The PIN comes in a header (the PIN page sends it with XHR), never in the URL.
        if (locked) { res.writeHead(429, SECURITY_HEADERS); res.end(); return }
        const given = req.headers['x-salma-pin']
        if (typeof given === 'string' && tokenOk(given, pin)) {
          fails = []
          res.writeHead(204, { ...SECURITY_HEADERS, 'Set-Cookie': screenCookie(opts.token, req) })
          res.end(); opts.log?.('tv: a screen was linked with the PIN'); return
        }
        fails.push(now)
        opts.log?.(`tv: wrong PIN (${fails.length}/${PIN_MAX_FAILS} in 10 minutes)`)
        res.writeHead(401, SECURITY_HEADERS); res.end(); return
      }
      if (pin && isPage) {
        return html(res, 200, pinPage({ bad: url.searchParams.get('bad') === '1', locked: locked || url.searchParams.get('locked') === '1' }), req.method === 'HEAD')
      }
      res.writeHead(403, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('رابط الشاشة غير صحيح'); return
    }
    if (url.pathname === '/' || url.pathname === '/pin') { res.writeHead(302, { ...SECURITY_HEADERS, Location: '/tv/' }); res.end(); return }
    if (url.pathname === '/tv' || url.pathname === '/tv/') {
      // "/tv" (no slash) would make the page's relative "state" URL point at
      // "/state": send the TV to "/tv/" first.
      if (url.pathname === '/tv') { res.writeHead(302, { ...SECURITY_HEADERS, Location: `/tv/${url.search}` }); res.end(); return }
      res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': 'text/html; charset=utf-8' })
      res.end(req.method === 'HEAD' ? undefined : tvPage({ big: url.searchParams.get('big') === '1' })); return
    }
    if (url.pathname === '/tv/beep.wav') {
      res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': 'audio/wav', 'Content-Length': String(TEST_TONE_WAV.length), 'Cache-Control': 'max-age=86400' })
      res.end(req.method === 'HEAD' ? undefined : TEST_TONE_WAV); return
    }
    if (url.pathname === '/tv/keepawake.mp4') {
      res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': 'video/mp4', 'Content-Length': String(KEEP_AWAKE_MP4.length) })
      res.end(req.method === 'HEAD' ? undefined : KEEP_AWAKE_MP4); return
    }
    const clip = /^\/tv\/say\/([a-f0-9]{12})\.mp3$/.exec(url.pathname)
    if (clip) {
      const mp3 = opts.audio?.(clip[1]) ?? null
      if (!mp3) { res.writeHead(404, SECURITY_HEADERS); res.end(); return }
      res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': 'audio/mpeg', 'Content-Length': String(mp3.length) })
      res.end(req.method === 'HEAD' ? undefined : mp3); return
    }
    if (url.pathname === '/tv/app' || url.pathname.startsWith('/tv/app/')) return appRoute(opts, url, req, res, challenges)
    if (url.pathname.startsWith('/tv/archive/')) return archiveRoute(opts, url, res, req)
    if (url.pathname === '/tv/ext/tasks') {
      const feed = opts.extTasks?.() ?? null
      const code = !feed ? 404 : feed.privacy ? 403 : 200
      res.writeHead(code, { ...SECURITY_HEADERS, 'Content-Type': 'application/json; charset=utf-8' })
      res.end(req.method === 'HEAD' ? undefined : JSON.stringify(code === 200 ? feed : { error: code === 403 ? 'privacy' : 'off' })); return
    }
    if (url.pathname === '/tv/state') {
      let body: string
      try { body = JSON.stringify(opts.snapshot()) } catch (err) {
        opts.log?.(`tv: snapshot failed: ${err}`)
        res.writeHead(500, SECURITY_HEADERS); res.end(); return
      }
      res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': 'application/json; charset=utf-8' })
      res.end(req.method === 'HEAD' ? undefined : body); return
    }
    res.writeHead(404, SECURITY_HEADERS); res.end()
  }
}

// CR-20: the app's page, manifest, icons (with the screen cookie), feed and
// actions (only with the app key, sent by the paired device or added by Caddy
// after a Face ID sign-in). The TV key alone can never act.
const APP_HEADERS = { ...SECURITY_HEADERS, 'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline' 'self'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" }
const iconCache: Record<string, Buffer> = {}
function appIcon(n: string): Buffer | null {
  if (!iconCache[n]) { try { iconCache[n] = fs.readFileSync(new URL(`./assets/app-icon-${n}.png`, import.meta.url)) } catch { return null } }
  return iconCache[n]
}
function appRoute(opts: Omit<TvServerOptions, 'port' | 'host'>, url: URL, req: http.IncomingMessage, res: http.ServerResponse, challenges: AppChallenges): void {
  const json = (code: number, v: unknown) => { res.writeHead(code, { ...APP_HEADERS, 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(v)) }
  const a = opts.app
  if (!a) return json(404, { error: 'off' })
  const p = url.pathname
  if (p === '/tv/app') { res.writeHead(302, { ...SECURITY_HEADERS, Location: '/tv/app/' }); res.end(); return }
  if (p === '/tv/app/') { res.writeHead(200, { ...APP_HEADERS, 'Content-Type': 'text/html; charset=utf-8' }); res.end(req.method === 'HEAD' ? undefined : appPage()); return }
  if (p === '/tv/app/manifest.json') { res.writeHead(200, { ...APP_HEADERS, 'Content-Type': 'application/manifest+json' }); res.end(APP_MANIFEST); return }
  if (p === '/tv/app/sw.js') { res.writeHead(200, { ...APP_HEADERS, 'Content-Type': 'text/javascript; charset=utf-8', 'Service-Worker-Allowed': '/tv/app/' }); res.end(APP_SW); return }
  const icon = /^\/tv\/app\/icon-(192|512)\.png$/.exec(p)
  if (icon) { const b = appIcon(icon[1]); if (!b) { res.writeHead(404, SECURITY_HEADERS); res.end(); return } res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': 'image/png', 'Cache-Control': 'max-age=86400' }); res.end(b); return }
  if (p === '/tv/app/challenge') return json(200, { n: challenges.issue() })
  if (p !== '/tv/app/feed' && p !== '/tv/app/act') return json(404, { error: 'not found' })
  if (p === '/tv/app/act' && req.method !== 'POST') { res.writeHead(405, { ...SECURITY_HEADERS, Allow: 'POST' }); res.end(); return }
  // Security: a signed one-time challenge from a paired device, or the bare
  // key only from the B5 proxy (Caddy, through the tunnel, after Face ID).
  const proxies = a.trustedProxy ?? ['10.66.0.1']
  const from = String(req.socket.remoteAddress ?? '').replace(/^::ffff:/, '')
  const viaProxy = proxies.includes(from) && appKeyOk(req.headers['x-salma-app-key'], a.key())
  const nonce = req.headers['x-salma-app-nonce'], sig = req.headers['x-salma-app-sig']
  const signedOk = (body: string) => typeof nonce === 'string' && challenges.take(nonce) && appSigOk({ key: a.key(), nonce, method: String(req.method), path: p, body, sig })
  if (p === '/tv/app/feed') {
    if (!viaProxy && !signedOk('')) { opts.log?.('tv: app request not signed by a paired device'); return json(401, { error: 'pair' }) }
    const feed = a.feed()
    if (!feed) return json(404, { error: 'off' })
    if (feed.privacy) return json(403, { error: 'privacy' })
    return json(200, feed)
  }
  // POST /tv/app/act: a small JSON body, the app key above, and a same-origin
  // custom header (a cross-site page cannot send it without a CORS preflight).
  let body = '', size = 0, done = false
  req.on('data', (c: Buffer) => { size += c.length; if (size > 2048) { done = true; json(413, { error: 'too big' }); req.destroy() } else body += c })
  req.on('end', () => {
    if (done) return
    if (!viaProxy && !signedOk(body)) { opts.log?.('tv: app action not signed by a paired device'); return json(401, { error: 'pair' }) }
    const r = parseAppAction(body)
    if (!r) return json(400, { error: 'bad request', message: 'طَلَبٌ غَيْرُ صَحِيحٍ' })
    a.act(r.action, r.code).then((out) => json(out.ok ? 200 : 409, out), (err) => { opts.log?.(`tv: app action failed: ${err}`); json(500, { ok: false, message: 'تَعَذَّرَ التَّنْفِيذُ، لَمْ يُرْسَلْ شَيْءٌ' }) })
  })
}

const clipText = (s: string, n: number) => { const t = String(s ?? '').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t }

function archiveRoute(opts: Omit<TvServerOptions, 'port' | 'host'>, url: URL, res: http.ServerResponse, req: http.IncomingMessage): void {
  const send = (code: number, v: unknown) => { res.writeHead(code, { ...SECURITY_HEADERS, 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(v)) }
  const a = opts.archive
  if (!a) return send(404, { error: 'off' })
  if (a.privacy()) { a.lock.closeAll(); return send(403, { error: 'privacy' }) }
  const q = url.searchParams
  // Security fix: the archive PIN and session ticket come in headers, not the URL.
  const hdr = (n: string) => { const v = req.headers[n]; return typeof v === 'string' ? v : null }
  const pinH = hdr('x-salma-pin'), ticket = hdr('x-salma-archive')
  const now = Date.now()
  const when = (ts: number) => whenLabel(ts * 1000, now, a.tz)
  const fail = (r: { error: string; minutes?: number }) => send(r.error === 'locked' ? 429 : 401, { error: r.error, minutes: r.minutes })
  const list = (chats: ArchiveChat[]) => chats.map((c, i) => ({ i, name: maskLabel(c.name), group: c.kind === 'group', text: clipText(c.lastText, 90), out: c.lastOut, when: when(c.lastTs), count: c.count }))
  switch (url.pathname) {
    case '/tv/archive/open': {
      const chats = a.view.chats()
      const r = a.lock.open(pinH, chats.map((c) => c.chatId))
      if (!r.ok) { opts.log?.(`tv: archive PIN refused (${r.error})`); return fail(r) }
      opts.log?.('tv: archive opened')
      return send(200, { t: r.value, days: 7, chats: list(chats) })
    }
    case '/tv/archive/list': {
      const chats = a.view.chats()
      if (!a.lock.touch(ticket, chats.map((c) => c.chatId))) return fail({ error: 'expired' })
      return send(200, { chats: list(chats) })
    }
    case '/tv/archive/chat': {
      const r = a.lock.chat(ticket, q.get('i'), pinH)
      if (!r.ok) { opts.log?.(`tv: archive chat refused (${r.error})`); return fail(r) }
      const msgs = a.view.messages(r.value)
      const name = a.view.chats().find((c) => c.chatId === r.value)?.name ?? ''
      return send(200, { name: maskLabel(name), msgs: msgs.map((m) => ({ out: m.out, who: maskLabel(m.who), text: clipText(m.text, 1500), when: when(m.ts) })) })
    }
    case '/tv/archive/search': {
      const chats = a.lock.touch(ticket)
      if (!chats) return fail({ error: 'expired' })
      const hits = a.view.search(clipText(q.get('q') ?? '', 80))
      const ids = chats.slice()
      const out = hits.map((h) => {
        let i = ids.indexOf(h.chatId); if (i < 0) { ids.push(h.chatId); i = ids.length - 1 }
        return { i, chat: maskLabel(h.chat), who: maskLabel(h.who), out: h.out, text: clipText(h.text, 200), when: when(h.ts) }
      })
      a.lock.touch(ticket, ids)
      return send(200, { results: out })
    }
    case '/tv/archive/close':
      a.lock.close(ticket); return send(200, { ok: true })
  }
  return send(404, { error: 'not found' })
}

export function startTvServer(opts: TvServerOptions): Promise<http.Server> {
  const server = http.createServer(tvHandler(opts))
  server.headersTimeout = 10_000
  server.requestTimeout = 15_000
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(opts.port, opts.host ?? '0.0.0.0', () => {
      server.off('error', reject)
      server.unref()
      resolve(server)
    })
  })
}
