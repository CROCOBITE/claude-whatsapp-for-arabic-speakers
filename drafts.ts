// Human-first drafts: the assistant proposes a reply, the owner approves it,
// and only then does anything leave the account.
//
// Everything that decides is here and pure (or takes the SQLite handle as an
// argument), so the rules can be tested without a WhatsApp connection:
//   - a draft is stored before any prompt goes out, with a short code;
//   - only the owner can decide it: a 👍/👎 reaction on the prompt itself, or a
//     message that is exactly «نعم CODE» / «لا CODE» / «تعديل CODE: …»;
//   - on the owner's own number the owner and the assistant share one account,
//     so the assistant chooses the id of every message it sends and remembers
//     it before sending; a message in self-chat with an id we did not choose
//     was written by the owner;
//   - a decision is a single atomic transition from 'pending', and an expired
//     draft can never be approved or sent.

import crypto from 'crypto'

type Database = any

export type DraftStatus = 'pending' | 'approved' | 'rejected' | 'sent' | 'expired' | 'failed'

export interface Draft {
  code: string
  chat_id: string
  text: string
  edited_text: string | null
  reply_to: string | null
  note: string | null
  status: DraftStatus
  created_at: number
  expires_at: number
  decided_at: number | null
  decided_by: string | null
  sent_id: string | null
  error: string | null
}

/** The text that will actually be sent: the owner's edit when there is one. */
export function finalText(d: Draft): string {
  return d.edited_text ?? d.text
}

// ---------------------------------------------------------------------------
// Codes and owner commands
// ---------------------------------------------------------------------------

// No 0/o, 1/l/i: the owner types the code on a phone keyboard.
const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'
export const CODE_LENGTH = 4

export function newDraftCode(taken: (code: string) => boolean = () => false): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = ''
    const bytes = crypto.randomBytes(CODE_LENGTH)
    for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length]
    if (!taken(code)) return code
  }
  throw new Error('could not allocate a free draft code')
}

export type OwnerCommand =
  | { action: 'approve'; code: string }
  | { action: 'reject'; code: string }
  | { action: 'edit'; code: string; text: string }
  | { action: 'send'; code: string; mode: SendMode; remember: boolean }

/** How one approved reply goes out. */
export type SendMode = 'text' | 'voice' | 'both'

const APPROVE_WORDS = '(?:نعم|موافق|yes|ok)'
const REJECT_WORDS = '(?:لا|رفض|no)'
const EDIT_WORDS = '(?:تعديل|عدل|edit)'
// Approve and choose how it goes out: «نص» text, «صوت» Salma's voice,
// «كلاهما» both. «دائما» also remembers the choice for this person.
const SEND_WORDS = '(نص|صوت|كلاهما|text|voice|both)'
const ALWAYS_WORDS = '(?:دائما|دائمًا|دائماً|دايما|always)'
const SEND_MODE: Record<string, SendMode> = { 'نص': 'text', text: 'text', 'صوت': 'voice', voice: 'voice', 'كلاهما': 'both', both: 'both' }
const CODE_RE = `([a-z0-9]{${CODE_LENGTH}})`

const APPROVE_RE = new RegExp(`^\\s*${APPROVE_WORDS}\\s+${CODE_RE}\\s*$`, 'iu')
const REJECT_RE = new RegExp(`^\\s*${REJECT_WORDS}\\s+${CODE_RE}\\s*$`, 'iu')
const SEND_RE = new RegExp(`^\\s*${SEND_WORDS}(\\s+${ALWAYS_WORDS})?\\s+${CODE_RE}\\s*$`, 'iu')
const EDIT_RE = new RegExp(`^\\s*${EDIT_WORDS}\\s+${CODE_RE}\\s*[:：]\\s*([\\s\\S]*\\S)\\s*$`, 'iu')

/**
 * Parse an owner's text decision. Strict on purpose: the whole message must be
 * the command, so a pasted prompt, a quote or a sentence that merely contains
 * «نعم» and a code never counts as approval.
 */
export function parseOwnerCommand(text: string | null | undefined): OwnerCommand | null {
  if (!text) return null
  // Hidden direction marks are common when typing Arabic next to Latin.
  const t = text.replace(/[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g, '')
  let m = EDIT_RE.exec(t)
  if (m) return { action: 'edit', code: m[1].toLowerCase(), text: m[2].trim() }
  m = APPROVE_RE.exec(t)
  if (m) return { action: 'approve', code: m[1].toLowerCase() }
  m = REJECT_RE.exec(t)
  if (m) return { action: 'reject', code: m[1].toLowerCase() }
  // Tashkeel on the command word («صَوْت») is fine.
  m = SEND_RE.exec(t.replace(/[\u064B-\u0652\u0670\u0640]/g, ''))
  if (m) return { action: 'send', code: m[3].toLowerCase(), mode: SEND_MODE[m[1].toLowerCase()], remember: !!m[2] }
  return null
}

const APPROVE_EMOJI = new Set(['👍', '👍🏻', '👍🏼', '👍🏽', '👍🏾', '👍🏿', '✅'])
const REJECT_EMOJI = new Set(['👎', '👎🏻', '👎🏼', '👎🏽', '👎🏾', '👎🏿', '❌'])

export function reactionDecision(emoji: string | null | undefined): 'approve' | 'reject' | null {
  if (!emoji) return null
  if (APPROVE_EMOJI.has(emoji)) return 'approve'
  if (REJECT_EMOJI.has(emoji)) return 'reject'
  return null
}

// ---------------------------------------------------------------------------
// Who wrote a message on the owner's own account
// ---------------------------------------------------------------------------

export type SelfChatVerdict = 'owner' | 'assistant' | 'not_self_chat'

/**
 * Classify a fromMe message. The account is shared by the owner and the
 * assistant, so `fromMe` alone says nothing about who typed it. The assistant
 * picks the id of every message it sends and records it before sending; a
 * fromMe message in the owner's chat with himself whose id we never chose is
 * the owner's.
 */
export function classifySelfChat(opts: {
  fromMe: boolean
  remoteJid: string | null | undefined
  messageId: string | null | undefined
  selfJids: string[]
  isAssistantId: (id: string) => boolean
}): SelfChatVerdict {
  if (!opts.fromMe || !opts.remoteJid || !opts.messageId) return 'not_self_chat'
  const user = bareUser(opts.remoteJid)
  if (!user || !opts.selfJids.some((j) => bareUser(j) === user)) return 'not_self_chat'
  return opts.isAssistantId(opts.messageId) ? 'assistant' : 'owner'
}

/** "2010…:12@s.whatsapp.net" → "2010…@s.whatsapp.net" (device suffix dropped). */
export function bareUser(jid: string | null | undefined): string | null {
  if (!jid) return null
  const at = jid.indexOf('@')
  if (at <= 0) return null
  const local = jid.slice(0, at).split(':')[0]
  const server = jid.slice(at + 1)
  if (!local || !server) return null
  return `${local}@${server}`
}

// ---------------------------------------------------------------------------
// Assistant-mode send guard
// ---------------------------------------------------------------------------

/**
 * In assistant mode nothing may reach a contact unless it is an approved
 * draft. Messages to the owner himself (self-chat, his other numbers) are
 * how the assistant asks for approval, so they stay open.
 */
export function sendAllowed(opts: {
  assistantMode: boolean
  jid: string
  messageId: string | undefined
  ownerTargets: string[]
  isPermitted: (id: string) => boolean
}): boolean {
  if (!opts.assistantMode) return true
  const user = bareUser(opts.jid)
  if (user && opts.ownerTargets.some((j) => bareUser(j) === user)) return true
  return !!opts.messageId && opts.isPermitted(opts.messageId)
}

// ---------------------------------------------------------------------------
// The prompt the owner sees
// ---------------------------------------------------------------------------

const SEND_LABEL: Record<SendMode, string> = { text: 'نَصٌّ', voice: 'بِصَوْتِ سَلْمَى', both: 'نَصٌّ وَصَوْتٌ مَعًا' }

export interface PromptOptions {
  inboundVoice?: boolean
  /** The person's reply mode: a saved one is what 👍 does; 'ask' (or none) asks the owner once. */
  mode?: SendMode | 'ask'
  /** Where the mode comes from, already in words ("مَحْفُوظَةٌ لِهَذَا الشَّخْصِ", "مِنْ قَائِمَةِ العائلة"). */
  modeFrom?: string
}

export function formatDraftPrompt(d: Pick<Draft, 'code' | 'text' | 'note'>, recipientLabel: string, opts: PromptOptions = {}): string {
  const lines = [
    `📝 مُسَوَّدَةُ رَدٍّ — الرَّمْزُ: ${d.code}`,
    `إِلَى: ${recipientLabel}`,
  ]
  if (opts.inboundVoice) lines.push('🎤 رِسَالَتُهُ صَوْتِيَّةٌ.')
  if (d.note) lines.push(`السَّبَبُ: ${d.note}`)
  lines.push(
    '',
    '────────',
    d.text,
    '────────',
    '',
  )
  const mode = opts.mode ?? 'ask'
  if (mode === 'ask') {
    lines.push(
      '❓ كَيْفَ أَرُدُّ عَلَى هَذَا الشَّخْصِ مِنَ الآنَ؟ اخْتَرْ مَرَّةً وَأَحْفَظُهَا:',
      `نص دائما ${d.code}  |  صوت دائما ${d.code}  |  كلاهما دائما ${d.code}`,
      '',
      '👍 = إِرْسَالٌ نَصًّا هَذِهِ المَرَّةَ    👎 = رَفْضٌ',
    )
  } else {
    lines.push(
      `🔁 طَرِيقَةُ الرَّدِّ: ${SEND_LABEL[mode]}${opts.modeFrom ? ` (${opts.modeFrom})` : ''}`,
      '',
      `👍 = إِرْسَالٌ ${SEND_LABEL[mode]}    👎 = رَفْضٌ`,
    )
  }
  lines.push(
    `أَوْ اكْتُبْ: نعم ${d.code}  |  لا ${d.code}  |  تعديل ${d.code}: نَصُّكَ`,
    `وَلِهَذِهِ المَرَّةِ فَقَطْ: نص ${d.code}  |  صوت ${d.code}  |  كلاهما ${d.code}`,
  )
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const DRAFTS_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS drafts (
  code        TEXT PRIMARY KEY,
  chat_id     TEXT NOT NULL,
  text        TEXT NOT NULL,
  edited_text TEXT,
  reply_to    TEXT,
  note        TEXT,
  status      TEXT NOT NULL DEFAULT 'pending',
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL,
  decided_at  INTEGER,
  decided_by  TEXT,
  sent_id     TEXT,
  error       TEXT
);
CREATE INDEX IF NOT EXISTS drafts_status ON drafts(status, expires_at);
CREATE TABLE IF NOT EXISTS draft_prompts (
  prompt_id TEXT PRIMARY KEY,
  code      TEXT NOT NULL REFERENCES drafts(code) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS assistant_sent_ids (
  id TEXT PRIMARY KEY,
  ts INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS assistant_sent_ids_ts ON assistant_sent_ids(ts);
`

export class DraftStore {
  private db: Database
  private now: () => number
  /** Codes used elsewhere (Q&A proposals), so an owner's «نعم CODE» is never ambiguous. */
  codeTaken: (code: string) => boolean = () => false

  constructor(db: Database, now: () => number = () => Math.floor(Date.now() / 1000)) {
    this.db = db
    this.now = now
    db.exec(DRAFTS_SCHEMA_SQL)
  }

  create(input: { chat_id: string; text: string; reply_to?: string | null; note?: string | null; ttlSec: number }): Draft {
    const text = input.text.trim()
    if (!text) throw new Error('draft text is empty')
    const ts = this.now()
    const code = newDraftCode((c) => !!this.get(c) || this.codeTaken(c))
    this.db.prepare(
      `INSERT INTO drafts (code, chat_id, text, reply_to, note, status, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`,
    ).run(code, input.chat_id, text, input.reply_to ?? null, input.note ?? null, ts, ts + Math.max(60, input.ttlSec))
    return this.get(code)!
  }

  get(code: string): Draft | null {
    return (this.db.prepare(`SELECT * FROM drafts WHERE code = ?`).get(code.toLowerCase()) as Draft) ?? null
  }

  addPrompt(code: string, promptId: string): void {
    this.db.prepare(`INSERT OR IGNORE INTO draft_prompts (prompt_id, code) VALUES (?, ?)`).run(promptId, code)
  }

  codeForPrompt(promptId: string): string | null {
    const row = this.db.prepare(`SELECT code FROM draft_prompts WHERE prompt_id = ?`).get(promptId) as any
    return row?.code ?? null
  }

  /**
   * The one transition out of 'pending'. Returns the updated draft, or a reason
   * when nothing changed. Atomic: two owners deciding at once cannot both win.
   */
  decide(code: string, decision: 'approve' | 'reject', by: string, editedText?: string): { ok: true; draft: Draft } | { ok: false; why: 'unknown' | 'expired' | 'already_decided'; draft: Draft | null } {
    const ts = this.now()
    const status: DraftStatus = decision === 'approve' ? 'approved' : 'rejected'
    const res = this.db.prepare(
      `UPDATE drafts SET status = ?, decided_at = ?, decided_by = ?, edited_text = COALESCE(?, edited_text)
       WHERE code = ? AND status = 'pending' AND expires_at > ?`,
    ).run(status, ts, by, decision === 'approve' ? (editedText?.trim() || null) : null, code.toLowerCase(), ts)
    const draft = this.get(code)
    if (res.changes === 1) return { ok: true, draft: draft! }
    if (!draft) return { ok: false, why: 'unknown', draft: null }
    if (draft.status === 'pending') {
      this.expire()
      return { ok: false, why: 'expired', draft: this.get(code) }
    }
    return { ok: false, why: draft.status === 'expired' ? 'expired' : 'already_decided', draft }
  }

  /**
   * Claim an approved draft for sending. Only an 'approved' draft with a
   * recorded approver can be claimed, and only once.
   */
  claimForSend(code: string): Draft | null {
    const res = this.db.prepare(
      `UPDATE drafts SET status = 'sent' WHERE code = ? AND status = 'approved' AND decided_by IS NOT NULL`,
    ).run(code.toLowerCase())
    return res.changes === 1 ? this.get(code) : null
  }

  markSent(code: string, sentId: string): void {
    this.db.prepare(`UPDATE drafts SET sent_id = ? WHERE code = ?`).run(sentId, code)
  }

  markFailed(code: string, error: string): void {
    this.db.prepare(`UPDATE drafts SET status = 'failed', error = ? WHERE code = ?`).run(error, code)
  }

  /** Pending drafts past their deadline become 'expired'. Returns how many. */
  expire(): number {
    return this.db.prepare(`UPDATE drafts SET status = 'expired' WHERE status = 'pending' AND expires_at <= ?`).run(this.now()).changes
  }

  list(status?: DraftStatus, limit = 50): Draft[] {
    if (status) return this.db.prepare(`SELECT * FROM drafts WHERE status = ? ORDER BY created_at DESC LIMIT ?`).all(status, limit) as Draft[]
    return this.db.prepare(`SELECT * FROM drafts ORDER BY created_at DESC LIMIT ?`).all(limit) as Draft[]
  }

  /** Drafts for one chat only (security fix: list_drafts is scoped to the chat being answered). */
  listForChat(chatId: string, status?: DraftStatus, limit = 50): Draft[] {
    if (status) return this.db.prepare(`SELECT * FROM drafts WHERE chat_id = ? AND status = ? ORDER BY created_at DESC LIMIT ?`).all(chatId, status, limit) as Draft[]
    return this.db.prepare(`SELECT * FROM drafts WHERE chat_id = ? ORDER BY created_at DESC LIMIT ?`).all(chatId, limit) as Draft[]
  }

  // Ids of messages the assistant itself sent (see classifySelfChat).
  rememberSentId(id: string): void {
    this.db.prepare(`INSERT OR IGNORE INTO assistant_sent_ids (id, ts) VALUES (?, ?)`).run(id, this.now())
  }

  isSentId(id: string): boolean {
    return !!this.db.prepare(`SELECT 1 FROM assistant_sent_ids WHERE id = ?`).get(id)
  }

  pruneSentIds(olderThanSec: number): number {
    return this.db.prepare(`DELETE FROM assistant_sent_ids WHERE ts < ?`).run(this.now() - olderThanSec).changes
  }
}

/**
 * Remembers the ids the assistant chose for its own messages. Memory first
 * (always works, even before the store opens), the store as the durable copy
 * so a restart does not turn the assistant's recent messages into "the owner's".
 */
export class AssistantIdRegistry {
  private recent = new Map<string, number>()
  private store: DraftStore | null = null
  private max: number

  constructor(max = 5000) { this.max = max }

  attach(store: DraftStore | null): void { this.store = store }

  remember(id: string): void {
    this.recent.set(id, Date.now())
    if (this.recent.size > this.max) {
      const oldest = this.recent.keys().next().value
      if (oldest !== undefined) this.recent.delete(oldest)
    }
    try { this.store?.rememberSentId(id) } catch {}
  }

  has(id: string): boolean {
    if (this.recent.has(id)) return true
    try { return !!this.store?.isSentId(id) } catch { return false }
  }
}
