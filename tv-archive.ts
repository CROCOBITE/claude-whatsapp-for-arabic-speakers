// CR-14: the screen's archive tab and the inbox refill after a restart.
//
// Read-only views of the last 7 days of the message store. Nothing here can
// send, approve or delete. The archive needs the archive PIN to open, and the
// PIN again for every conversation (owner's decision, 23 Dec 2026); it locks
// itself after 2 minutes without a touch.

import crypto from 'node:crypto'
import { normalizeArabic, hasArabic } from './arabic-normalize.ts'

export const ARCHIVE_DAYS = 7
const DAY = 86_400

/** The small part of better-sqlite3 we use (tests pass an in-memory DB). */
export interface ArchiveDb { prepare(sql: string): { all(...p: any[]): any[] } }

export interface ArchiveChat { chatId: string; name: string; kind: 'dm' | 'group'; lastTs: number; lastText: string; lastOut: boolean; count: number }
export interface ArchiveMsg { ts: number; out: boolean; who: string; text: string }

/** Rows nobody can read: empty text and the "[message received]" stand-in. */
const EMPTY = /^\s*$|^\[message received\]$/

const skipChat = (id: string) => id === 'status@broadcast' || id.endsWith('@newsletter') || id.endsWith('@broadcast')

export class ArchiveView {
  private db: () => ArchiveDb | null
  private name: (chatId: string, pushName: string | null) => string
  private now: () => number
  constructor(o: { db: () => ArchiveDb | null; name: (chatId: string, pushName: string | null) => string; now?: () => number }) {
    this.db = o.db; this.name = o.name; this.now = o.now ?? (() => Math.floor(Date.now() / 1000))
  }
  since(): number { return this.now() - ARCHIVE_DAYS * DAY }

  /** Chats with a message in the last 7 days, newest first. */
  chats(limit = 200): ArchiveChat[] {
    const db = this.db(); if (!db) return []
    try {
      const rows = db.prepare(`SELECT chat_id, MAX(ts) AS last_ts, COUNT(*) AS n,
          (SELECT text FROM messages b WHERE b.chat_id = a.chat_id AND b.ts >= @since ORDER BY ts DESC, rowid DESC LIMIT 1) AS last_text,
          (SELECT direction FROM messages b WHERE b.chat_id = a.chat_id AND b.ts >= @since ORDER BY ts DESC, rowid DESC LIMIT 1) AS last_dir,
          (SELECT push_name FROM messages b WHERE b.chat_id = a.chat_id AND b.direction = 'in' AND b.push_name IS NOT NULL ORDER BY ts DESC LIMIT 1) AS push
        FROM messages a WHERE ts >= @since GROUP BY chat_id ORDER BY last_ts DESC LIMIT @limit`).all({ since: this.since(), limit: limit + 20 })
      return rows.filter((r) => !skipChat(r.chat_id)).slice(0, limit).map((r) => ({
        chatId: r.chat_id, name: this.name(r.chat_id, r.push), kind: r.chat_id.endsWith('@g.us') ? 'group' : 'dm',
        lastTs: r.last_ts, lastText: EMPTY.test(r.last_text ?? '') ? '' : r.last_text, lastOut: r.last_dir === 'out', count: r.n,
      }))
    } catch { return [] }
  }

  /** One chat's last 7 days, oldest first (reads like WhatsApp). */
  messages(chatId: string, limit = 300): ArchiveMsg[] {
    const db = this.db(); if (!db || skipChat(chatId)) return []
    try {
      const rows = db.prepare(`SELECT ts, direction, push_name, sender_id, text FROM messages
        WHERE chat_id = @chat AND ts >= @since ORDER BY ts DESC, rowid DESC LIMIT @limit`).all({ chat: chatId, since: this.since(), limit })
      return rows.filter((r) => !EMPTY.test(r.text ?? '')).reverse().map((r) => ({
        ts: r.ts, out: r.direction === 'out', text: r.text,
        who: r.direction === 'out' ? 'أَنْتَ' : this.name(r.sender_id || chatId, r.push_name),
      }))
    } catch { return [] }
  }

  /** Full-text search over the last 7 days (the Arabic index when the words are Arabic). */
  search(q: string, limit = 50): Array<ArchiveMsg & { chatId: string; chat: string }> {
    const db = this.db(); if (!db) return []
    const words = String(q ?? '').replace(/["*():^{}\[\]\\-]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 8)
    if (!words.length) return []
    const run = (fts: string, match: string) => db.prepare(`SELECT m.chat_id, m.ts, m.direction, m.push_name, m.sender_id, m.text FROM messages m
        JOIN ${fts} f ON f.rowid = m.rowid WHERE ${fts} MATCH @match AND m.ts >= @since ORDER BY m.ts DESC LIMIT @limit`).all({ match, since: this.since(), limit })
    const plain = words.map((w) => `"${w}"*`).join(' ')
    let rows: any[] = []
    try {
      // Arabic words use the normalized index (no tashkeel, one alef); an
      // older store without it falls back to the plain index.
      rows = hasArabic(plain) ? run('messages_fts_ar', words.map((w) => `"${normalizeArabic(w)}"*`).join(' ')) : run('messages_fts', plain)
    } catch {
      try { rows = run('messages_fts', plain) } catch { return [] }
    }
    return rows.filter((r) => !skipChat(r.chat_id) && !EMPTY.test(r.text ?? '')).map((r) => ({
      chatId: r.chat_id, chat: this.name(r.chat_id, r.chat_id.endsWith('@g.us') || r.direction === 'out' ? null : r.push_name), ts: r.ts, out: r.direction === 'out', text: r.text,
      who: r.direction === 'out' ? 'أَنْتَ' : this.name(r.sender_id || r.chat_id, r.push_name),
    }))
  }

  /** For the inbox refill: direct messages and group messages of the last 7 days. */
  recent(limit = 100): { inbox: Array<{ chatId: string; name: string; text: string; ts: number; answered: boolean }>; groups: Array<{ chatId: string; name: string; who: string; text: string; ts: number }> } {
    const db = this.db(); if (!db) return { inbox: [], groups: [] }
    try {
      const rows = db.prepare(`SELECT chat_id, ts, push_name, sender_id, text,
          EXISTS (SELECT 1 FROM messages o WHERE o.chat_id = m.chat_id AND o.direction = 'out' AND o.ts >= m.ts) AS answered
        FROM messages m WHERE direction = 'in' AND ts >= @since ORDER BY ts DESC, rowid DESC LIMIT @n`).all({ since: this.since(), n: limit * 4 })
      const inbox: any[] = [], groups: any[] = []
      for (const r of rows) {
        if (skipChat(r.chat_id) || EMPTY.test(r.text ?? '')) continue
        if (r.chat_id.endsWith('@g.us')) {
          if (groups.length < limit) groups.push({ chatId: r.chat_id, name: this.name(r.chat_id, null), who: this.name(r.sender_id || r.chat_id, r.push_name), text: r.text, ts: r.ts })
        } else if (inbox.length < limit) {
          inbox.push({ chatId: r.chat_id, name: this.name(r.chat_id, r.push_name), text: r.text, ts: r.ts, answered: !!r.answered })
        }
      }
      return { inbox, groups }
    } catch { return { inbox: [], groups: [] } }
  }
}

// ---------------------------------------------------------------------------
// The lock: archive PIN to open, the PIN again for each conversation.
// ---------------------------------------------------------------------------

export const ARCHIVE_IDLE_MS = 2 * 60_000
const MAX_FAILS = 5
const FAIL_WINDOW_MS = 15 * 60_000

function same(a: string, b: string): boolean {
  const x = crypto.createHash('sha256').update(String(a)).digest(), y = crypto.createHash('sha256').update(String(b)).digest()
  return crypto.timingSafeEqual(x, y)
}

export type LockResult<T> = { ok: true; value: T } | { ok: false; error: 'locked' | 'pin' | 'expired'; minutes?: number }

/**
 * Tickets live in memory. A ticket lists the chats it showed, so the screen
 * asks for "chat 3", never for a phone number.
 */
export class ArchiveLock {
  private pin: () => string
  private now: () => number
  private fails: number[] = []
  private tickets = new Map<string, { last: number; chats: string[] }>()
  constructor(o: { pin: () => string; now?: () => number }) { this.pin = o.pin; this.now = o.now ?? Date.now }

  private prune(): void {
    const t = this.now()
    this.fails = this.fails.filter((f) => t - f < FAIL_WINDOW_MS)
    for (const [k, v] of this.tickets) if (t - v.last > ARCHIVE_IDLE_MS) this.tickets.delete(k)
  }
  locked(): number {
    this.prune()
    return this.fails.length >= MAX_FAILS ? Math.ceil((FAIL_WINDOW_MS - (this.now() - this.fails[0])) / 60_000) : 0
  }
  private check(p: unknown): LockResult<true> {
    const wait = this.locked()
    if (wait) return { ok: false, error: 'locked', minutes: wait }
    const pin = this.pin()
    if (!/^\d{6}$/.test(pin) || typeof p !== 'string' || !same(p, pin)) {
      this.fails.push(this.now())
      const w = this.locked()
      return w ? { ok: false, error: 'locked', minutes: w } : { ok: false, error: 'pin' }
    }
    this.fails = []
    return { ok: true, value: true }
  }

  /** PIN → a new ticket for the chat list. */
  open(p: unknown, chats: string[]): LockResult<string> {
    const c = this.check(p); if (!c.ok) return c
    if (this.tickets.size > 20) this.tickets.clear()
    const t = crypto.randomBytes(18).toString('base64url')
    this.tickets.set(t, { last: this.now(), chats })
    return { ok: true, value: t }
  }
  /** A live ticket, touched; null when it expired. */
  touch(t: unknown, chats?: string[]): string[] | null {
    this.prune()
    const v = typeof t === 'string' ? this.tickets.get(t) : undefined
    if (!v) return null
    v.last = this.now(); if (chats) v.chats = chats
    return v.chats
  }
  /** Ticket + PIN again → the chat id behind index i. */
  chat(t: unknown, i: unknown, p: unknown): LockResult<string> {
    const chats = this.touch(t)
    if (!chats) return { ok: false, error: 'expired' }
    const c = this.check(p); if (!c.ok) return c
    const n = Number(i)
    if (!Number.isInteger(n) || n < 0 || n >= chats.length) return { ok: false, error: 'expired' }
    return { ok: true, value: chats[n] }
  }
  close(t: unknown): void { if (typeof t === 'string') this.tickets.delete(t) }
  closeAll(): void { this.tickets.clear() }
}
