// Work package 5 (rules side): importance, VIPs, spam, the digest, and the
// tashkeel check for Fusha drafts. Pure functions plus a small store on the
// same SQLite file; the WhatsApp wiring lives in server.ts.
//
// Human first, again: the model may SUGGEST that a sender is spam, but only an
// owner command («مزعج …») sends the firm message and blocks the number.

import { normalizeArabic } from './arabic-normalize.ts'

type Database = any

/**
 * Status updates (status@broadcast), broadcast lists (@broadcast) and
 * channels (@newsletter) are not conversations: the assistant never indexes,
 * ranks or answers them. Status posts have their own section on the TV.
 */
export function isNotAChat(jid: string | null | undefined): boolean {
  if (!jid) return true
  return jid === 'status@broadcast' || jid.endsWith('@broadcast') || jid.endsWith('@newsletter')
}

// ---------------------------------------------------------------------------
// The spam message (approved by the owner: firm, no threats, nothing untrue)
// ---------------------------------------------------------------------------

/**
 * "Please do not message this number again. This number does not accept
 * unwanted messages, and your number has been blocked."
 * Deliberately says nothing about reports, police or courts: the plugin
 * cannot report anyone, and threats are not ours to make.
 */
export const HINDI_SPAM_MESSAGE =
  'कृपया इस नंबर पर दोबारा संदेश न भेजें। यह नंबर अनचाहे संदेश स्वीकार नहीं करता, और आपका नंबर ब्लॉक कर दिया गया है।'

// ---------------------------------------------------------------------------
// Owner commands
// ---------------------------------------------------------------------------

export type AssistantOwnerCommand =
  | { action: 'spam'; jid: string }
  | { action: 'unspam'; jid: string }
  | { action: 'vip'; jid: string }
  | { action: 'unvip'; jid: string }
  | { action: 'digest' }
  | { action: 'privacy' }
  | { action: 'list_mode'; list: string; mode: ReplyMode }
  | { action: 'lists' }
  | { action: 'contact_mode'; jid: string; mode: ReplyMode }

const MARKS = '[\\u064B-\\u0652\\u0670\\u0640]*'
function kw(word: string): string {
  return [...word].map((ch) => ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + MARKS).join('')
}
const ALT = (...words: string[]) => `(?:${words.map(kw).join('|')})`
const PHONE = '([+\\u0660-\\u0669\\u06F0-\\u06F90-9][\\s\\-\\u0660-\\u0669\\u06F0-\\u06F90-9]{5,24})'

const CMD = (words: string) => new RegExp(`^\\s*${words}\\s+${PHONE}\\s*$`, 'iu')
const SPAM_RE = CMD(ALT('مزعج', 'spam'))
const UNSPAM_RE = CMD(ALT('فك', 'unspam'))
const VIP_RE = CMD(ALT('مهم', 'vip'))
const UNVIP_RE = CMD(ALT('عادي', 'unvip'))
const DIGEST_RE = new RegExp(`^\\s*${ALT('الملخص', 'digest')}\\s*$`, 'iu')
// TV privacy mode: hides message text on the screen (toggle).
// Reply modes (the "secretary"): «قائمة العائلة: صوت», «القوائم»,
// «طريقة الرد +20…: نص».
const MODE_ALT = ALT('نص', 'صوت', 'كلاهما', 'اسأل', 'text', 'voice', 'both', 'ask')
const LIST_MODE_RE = new RegExp(`^\\s*${ALT('قائمة', 'list')}\\s+(.{1,60}?)\\s*[:：]\\s*(${MODE_ALT})\\s*$`, 'iu')
const LISTS_RE = new RegExp(`^\\s*${ALT('القوائم', 'lists')}\\s*$`, 'iu')
const CONTACT_MODE_RE = new RegExp(`^\\s*${ALT('طريقة الرد', 'reply mode')}\\s+${PHONE}\\s*[:：]\\s*(${MODE_ALT})\\s*$`, 'iu')
const PRIVACY_RE = new RegExp(`^\\s*${ALT('خصوصية', 'privacy')}\\s*$`, 'iu')

// ---------------------------------------------------------------------------
// Reply modes
// ---------------------------------------------------------------------------

/** How an approved reply goes out: text, Salma's voice, both, or ask the owner. */
export type ReplyMode = 'text' | 'voice' | 'both' | 'ask'

/** «نص» / «صُوت» / «كلاهما» / «اسأل» (tashkeel ignored) or the English word. */
export function modeWord(w: string | null | undefined): ReplyMode | null {
  const n = normalizeArabic(String(w ?? '').toLowerCase()).trim()
  const map: Record<string, ReplyMode> = { نص: 'text', text: 'text', صوت: 'voice', voice: 'voice', كلاهما: 'both', both: 'both', اسال: 'ask', ask: 'ask' }
  for (const [k, v] of Object.entries(map)) if (normalizeArabic(k) === n) return v
  return null
}

export const MODE_LABEL: Record<ReplyMode, string> = {
  text: 'نَصٌّ',
  voice: 'بِصَوْتِ سَلْمَى',
  both: 'نَصٌّ وَصَوْتٌ مَعًا',
  ask: 'اسْأَلْنِي',
}

export interface ModeResolution { mode: ReplyMode; source: 'contact' | 'list' | 'default'; list?: string }

export function formatLists(rows: Array<{ name: string; mode: ReplyMode | null; members: number }>): string {
  if (!rows.length) {
    return 'لَمْ تَصِلْنِي قَوَائِمُ مِنْ وَاتْسَابَ بَعْدُ. اصْنَعْ قَائِمَةً فِي التَّطْبِيقِ (أَوْ عَدِّلْ وَاحِدَةً) ثُمَّ أَعِدِ الأَمْرَ. وَيَبْقَى حِفْظُ الطَّرِيقَةِ لِكُلِّ شَخْصٍ يَعْمَلُ.'
  }
  return ['📋 قَوَائِمُكَ وَطَرِيقَةُ الرَّدِّ:', ...rows.map((r) => `• ${r.name} (${r.members}): ${r.mode ? MODE_LABEL[r.mode] : 'لَمْ تُحَدَّدْ'}`), '', 'لِلتَّحْدِيدِ: قائمة الاسم: نص | صوت | كلاهما | اسأل'].join('\n')
}

/** "+20 100-123 4567" or Arabic-Indic digits → "201001234567@s.whatsapp.net". */
export function phoneToJid(raw: string): string | null {
  const digits = raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[^0-9]/g, '')
  if (digits.length < 8 || digits.length > 15) return null
  return `${digits}@s.whatsapp.net`
}

export function parseAssistantOwnerCommand(text: string | null | undefined): AssistantOwnerCommand | null {
  if (!text) return null
  const t = text.replace(/[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g, '')
  if (DIGEST_RE.test(t)) return { action: 'digest' }
  if (PRIVACY_RE.test(t)) return { action: 'privacy' }
  if (LISTS_RE.test(t)) return { action: 'lists' }
  let mm = LIST_MODE_RE.exec(t)
  if (mm) {
    const mode = modeWord(mm[2])
    if (mode) return { action: 'list_mode', list: mm[1].trim(), mode }
  }
  mm = CONTACT_MODE_RE.exec(t)
  if (mm) {
    const jid = phoneToJid(mm[1])
    const mode = modeWord(mm[2])
    if (jid && mode) return { action: 'contact_mode', jid, mode }
  }
  for (const [re, action] of [[SPAM_RE, 'spam'], [UNSPAM_RE, 'unspam'], [VIP_RE, 'vip'], [UNVIP_RE, 'unvip']] as const) {
    const m = re.exec(t)
    if (m) {
      const jid = phoneToJid(m[1])
      if (jid) return { action, jid }
    }
  }
  return null
}

// ---------------------------------------------------------------------------
// Importance
// ---------------------------------------------------------------------------

export type Importance = 1 | 2 | 3 // 1 normal, 2 notable, 3 urgent

// Normalized forms (normalizeArabic drops tashkeel, unifies letters, strips «ال»).
const URGENT_WORDS = [
  'عاجل', 'ضروري', 'طوارئ', 'مستشفي', 'اسعاف', 'حادث', 'وفاه', 'توفي', 'فورا', 'حالا', 'الحقني', 'ساعدني', 'نجده',
  'urgent', 'emergency', 'asap', 'hospital', 'accident',
]
const URGENT_SET = new Set(URGENT_WORDS.map((w) => normalizeArabic(w)))

export function urgentWordsIn(text: string): string[] {
  const words = normalizeArabic((text || '').toLowerCase()).split(/[^\p{L}\p{N}]+/u)
  return [...new Set(words.filter((w) => URGENT_SET.has(w)))]
}

export interface ImportanceInput {
  text: string
  isVip: boolean
  recentFromSender: number // messages from this sender in the last 10 minutes, this one included
  brain?: Importance | null
}

export function ruleImportance(i: ImportanceInput): { level: Importance; reasons: string[] } {
  const reasons: string[] = []
  if (i.isVip) reasons.push('vip')
  const words = urgentWordsIn(i.text)
  if (words.length) reasons.push(`words:${words.join(',')}`)
  if (i.recentFromSender >= 4) reasons.push(`repeated:${i.recentFromSender}`)
  if (i.brain === 3) reasons.push('brain')
  const level: Importance = reasons.length ? 3 : i.brain === 2 ? 2 : 1
  return { level, reasons }
}

export function formatUrgentAlert(sender: string, text: string, reasons: string[]): string {
  const why = reasons.map((r) => r === 'vip' ? 'مِنَ المُهِمِّينَ'
    : r === 'brain' ? 'تَقْدِيرُ النَّمُوذَجِ'
    : r.startsWith('words:') ? `كَلِمَاتٌ: ${r.slice(6)}`
    : r.startsWith('repeated:') ? `${r.slice(9)} رَسَائِلَ فِي دَقَائِقَ`
    : r).join('، ')
  return `🚨 رِسَالَةٌ عَاجِلَةٌ مِنْ ${sender}\n(${why})\n\n${text.slice(0, 600)}`
}

// ---------------------------------------------------------------------------
// Fusha check
// ---------------------------------------------------------------------------

const ARABIC_LETTER = /[\u0621-\u063A\u0641-\u064A]/g
const HARAKA = /[\u064B-\u0652]/g

/** Marks per Arabic letter (fully vocalized Fusha is roughly 0.7–1.0). */
export function tashkeelRatio(text: string): number {
  const letters = (text.match(ARABIC_LETTER) || []).length
  if (!letters) return 1
  return (text.match(HARAKA) || []).length / letters
}

/** True when an Arabic draft is clearly under-vocalized. Short or non-Arabic text passes. */
export function needsTashkeelWarning(text: string, threshold = 0.5): boolean {
  const letters = (text.match(ARABIC_LETTER) || []).length
  if (letters < 12) return false
  return tashkeelRatio(text) < threshold
}

export const TASHKEEL_WARNING = '⚠️ تَشْكِيلٌ نَاقِصٌ: رَاجِعِ النَّصَّ قَبْلَ المُوَافَقَةِ.'

// ---------------------------------------------------------------------------
// Digest
// ---------------------------------------------------------------------------

export interface DigestItem {
  id: number
  chat_id: string
  sender_label: string
  text: string
  importance: Importance
  ts: number
}

export function formatDigest(items: DigestItem[], maxPerSender = 2): string {
  if (!items.length) return '📭 لَا رَسَائِلَ جَدِيدَةً مُنْذُ آخِرِ مُلَخَّصٍ.'
  const bySender = new Map<string, DigestItem[]>()
  for (const it of items) {
    const list = bySender.get(it.chat_id) ?? []
    list.push(it)
    bySender.set(it.chat_id, list)
  }
  const groups = [...bySender.values()].sort((a, b) =>
    Math.max(...b.map((x) => x.importance)) - Math.max(...a.map((x) => x.importance)) || b.length - a.length)
  const lines = [`📬 مُلَخَّصُ الرَّسَائِلِ (${items.length} مِنْ ${groups.length} أَشْخَاصٍ):`]
  for (const g of groups) {
    const top = Math.max(...g.map((x) => x.importance))
    const mark = top === 3 ? '🚨' : top === 2 ? '🔸' : '•'
    lines.push(`${mark} ${g[0].sender_label} (${g.length}):`)
    for (const it of g.slice(-maxPerSender)) lines.push(`   – ${it.text.replace(/\s+/g, ' ').slice(0, 140)}`)
  }
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const ASSISTANT_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS assistant_vip (
  jid TEXT PRIMARY KEY,
  ts  INTEGER NOT NULL,
  by  TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS assistant_spam (
  jid TEXT PRIMARY KEY,
  ts  INTEGER NOT NULL,
  by  TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS assistant_digest (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id      TEXT NOT NULL,
  sender_id    TEXT,
  sender_label TEXT NOT NULL,
  text         TEXT NOT NULL,
  importance   INTEGER NOT NULL,
  ts           INTEGER NOT NULL,
  digested     INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS assistant_digest_pending ON assistant_digest(digested, ts);
CREATE INDEX IF NOT EXISTS assistant_digest_sender ON assistant_digest(sender_id, ts);
CREATE TABLE IF NOT EXISTS assistant_reply_mode (
  jid  TEXT PRIMARY KEY,
  mode TEXT NOT NULL,
  ts   INTEGER NOT NULL,
  by   TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS wa_labels (
  id      TEXT PRIMARY KEY,
  name    TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS wa_label_chats (
  label_id TEXT NOT NULL,
  jid      TEXT NOT NULL,
  PRIMARY KEY (label_id, jid)
);
CREATE TABLE IF NOT EXISTS list_reply_mode (
  name_key TEXT PRIMARY KEY,
  mode     TEXT NOT NULL,
  ts       INTEGER NOT NULL,
  by       TEXT NOT NULL
);
`

/** List names compare without tashkeel, case or extra spaces. */
export function listKey(name: string): string {
  return normalizeArabic(String(name ?? '').toLowerCase()).replace(/\s+/g, ' ').trim()
}

/** "2010…:3@s.whatsapp.net" and "2010…@s.whatsapp.net" are the same person. */
function userOf(jid: string): string {
  const at = jid.indexOf('@')
  return at > 0 ? `${jid.slice(0, at).split(':')[0]}@${jid.slice(at + 1)}` : jid
}

export class AssistantStore {
  private db: Database
  private now: () => number

  constructor(db: Database, now: () => number = () => Math.floor(Date.now() / 1000)) {
    this.db = db
    this.now = now
    db.exec(ASSISTANT_SCHEMA_SQL)
  }

  setVip(jid: string, on: boolean, by: string): void {
    if (on) this.db.prepare(`INSERT OR REPLACE INTO assistant_vip (jid, ts, by) VALUES (?, ?, ?)`).run(userOf(jid), this.now(), by)
    else this.db.prepare(`DELETE FROM assistant_vip WHERE jid = ?`).run(userOf(jid))
  }

  isVip(...jids: Array<string | null | undefined>): boolean {
    return jids.some((j) => !!j && !!this.db.prepare(`SELECT 1 FROM assistant_vip WHERE jid = ?`).get(userOf(j)))
  }

  setSpam(jid: string, on: boolean, by: string): void {
    if (on) this.db.prepare(`INSERT OR REPLACE INTO assistant_spam (jid, ts, by) VALUES (?, ?, ?)`).run(userOf(jid), this.now(), by)
    else this.db.prepare(`DELETE FROM assistant_spam WHERE jid = ?`).run(userOf(jid))
  }

  isSpam(...jids: Array<string | null | undefined>): boolean {
    return jids.some((j) => !!j && !!this.db.prepare(`SELECT 1 FROM assistant_spam WHERE jid = ?`).get(userOf(j)))
  }

  /** Record an inbound for the digest; returns how many this sender sent in the last 10 minutes (this one included). */
  record(item: { chat_id: string; sender_id: string | null; sender_label: string; text: string; importance: Importance; digested?: boolean }): number {
    const ts = this.now()
    this.db.prepare(
      `INSERT INTO assistant_digest (chat_id, sender_id, sender_label, text, importance, ts, digested) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(item.chat_id, item.sender_id, item.sender_label, item.text.slice(0, 2000), item.importance, ts, item.digested ? 1 : 0)
    return this.recentFrom(item.sender_id ?? item.chat_id)
  }

  recentFrom(senderId: string, windowSec = 600): number {
    const row = this.db.prepare(
      `SELECT COUNT(*) AS n FROM assistant_digest WHERE (sender_id = ? OR chat_id = ?) AND ts > ?`,
    ).get(senderId, senderId, this.now() - windowSec) as any
    return row?.n ?? 0
  }

  setImportance(chatId: string, importance: Importance): void {
    this.db.prepare(
      `UPDATE assistant_digest SET importance = MAX(importance, ?) WHERE id = (SELECT MAX(id) FROM assistant_digest WHERE chat_id = ?)`,
    ).run(importance, chatId)
  }

  /** Items not yet in a digest, oldest first; marks them digested. */
  takeDigest(limit = 200): DigestItem[] {
    const rows = this.db.prepare(
      `SELECT id, chat_id, sender_label, text, importance, ts FROM assistant_digest WHERE digested = 0 ORDER BY ts ASC LIMIT ?`,
    ).all(limit) as DigestItem[]
    if (rows.length) {
      const mark = this.db.prepare(`UPDATE assistant_digest SET digested = 1 WHERE id = ?`)
      this.db.transaction(() => { for (const r of rows) mark.run(r.id) })()
    }
    return rows
  }

  // --- reply modes ---------------------------------------------------------

  setContactMode(jid: string, mode: ReplyMode, by: string): void {
    this.db.prepare(`INSERT OR REPLACE INTO assistant_reply_mode (jid, mode, ts, by) VALUES (?, ?, ?, ?)`).run(userOf(jid), mode, this.now(), by)
  }

  contactMode(...jids: Array<string | null | undefined>): ReplyMode | null {
    for (const j of jids) {
      if (!j) continue
      const r = this.db.prepare(`SELECT mode FROM assistant_reply_mode WHERE jid = ?`).get(userOf(j)) as any
      if (r) return r.mode
    }
    return null
  }

  /** WhatsApp list (label) created, renamed or deleted. */
  upsertLabel(id: string, name: string, deleted: boolean): void {
    this.db.prepare(`INSERT OR REPLACE INTO wa_labels (id, name, deleted) VALUES (?, ?, ?)`).run(String(id), String(name ?? '').slice(0, 100), deleted ? 1 : 0)
  }

  setLabelChat(labelId: string, jid: string, on: boolean): void {
    if (on) this.db.prepare(`INSERT OR IGNORE INTO wa_label_chats (label_id, jid) VALUES (?, ?)`).run(String(labelId), userOf(jid))
    else this.db.prepare(`DELETE FROM wa_label_chats WHERE label_id = ? AND jid = ?`).run(String(labelId), userOf(jid))
  }

  /** Set a list's mode by its name; returns the list's real name, or null if no such list arrived from WhatsApp. */
  setListMode(name: string, mode: ReplyMode, by: string): string | null {
    const key = listKey(name)
    const labels = this.db.prepare(`SELECT name FROM wa_labels WHERE deleted = 0`).all() as Array<{ name: string }>
    const hit = labels.find((l) => listKey(l.name) === key)
    if (!hit) return null
    this.db.prepare(`INSERT OR REPLACE INTO list_reply_mode (name_key, mode, ts, by) VALUES (?, ?, ?, ?)`).run(key, mode, this.now(), by)
    return hit.name
  }

  lists(): Array<{ name: string; mode: ReplyMode | null; members: number }> {
    const rows = this.db.prepare(
      `SELECT l.id, l.name, (SELECT COUNT(*) FROM wa_label_chats c WHERE c.label_id = l.id) AS members FROM wa_labels l WHERE l.deleted = 0 ORDER BY l.name`,
    ).all() as Array<{ id: string; name: string; members: number }>
    const mode = this.db.prepare(`SELECT mode FROM list_reply_mode WHERE name_key = ?`)
    return rows.map((r) => ({ name: r.name, members: r.members, mode: ((mode.get(listKey(r.name)) as any)?.mode ?? null) as ReplyMode | null }))
  }

  /**
   * The mode for a chat: the contact's own setting, else its lists' (when
   * its lists disagree, ask), else ask.
   */
  resolveMode(...jids: Array<string | null | undefined>): ModeResolution {
    const own = this.contactMode(...jids)
    if (own) return { mode: own, source: 'contact' }
    const ids = jids.filter((j): j is string => !!j).map(userOf)
    if (ids.length) {
      const rows = this.db.prepare(
        `SELECT DISTINCT l.name FROM wa_label_chats c JOIN wa_labels l ON l.id = c.label_id WHERE l.deleted = 0 AND c.jid IN (${ids.map(() => '?').join(',')})`,
      ).all(...ids) as Array<{ name: string }>
      const mode = this.db.prepare(`SELECT mode FROM list_reply_mode WHERE name_key = ?`)
      const set = rows.map((r) => ({ name: r.name, mode: (mode.get(listKey(r.name)) as any)?.mode as ReplyMode | undefined })).filter((r) => r.mode)
      const modes = new Set(set.map((r) => r.mode))
      if (modes.size === 1) return { mode: set[0].mode!, source: 'list', list: set[0].name }
      if (modes.size > 1) return { mode: 'ask', source: 'list', list: set.map((r) => r.name).join('، ') }
    }
    return { mode: 'ask', source: 'default' }
  }

  prune(olderThanSec = 30 * 24 * 3600): number {
    return this.db.prepare(`DELETE FROM assistant_digest WHERE ts < ?`).run(this.now() - olderThanSec).changes
  }
}

// ---------------------------------------------------------------------------
// Messages that are only kept and shown, never answered
// ---------------------------------------------------------------------------

/**
 * In assistant mode some inbound messages are only for reading and never reach
 * the agent, the digest, the urgent alert or the model:
 *  - 'status': WhatsApp status posts (chat "status@broadcast"), TV only;
 *  - 'group': archived and on the TV; groups the owner has not configured. Configured groups keep
 *    their own rules (allowFrom, requireMention) and are not touched here.
 * null = handle the message the normal way.
 */
export function passiveKind(chatId: string, o: { assistantMode: boolean; groupConfigured: boolean }): 'status' | 'group' | null {
  if (chatId === 'status@broadcast') return 'status'
  if (o.assistantMode && chatId.endsWith('@g.us') && !o.groupConfigured) return 'group'
  return null
}
