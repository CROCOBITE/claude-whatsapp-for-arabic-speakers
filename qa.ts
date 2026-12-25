// Approved answers (work package 4): the one exception to "human first".
//
// The owner approves an answer once; after that the assistant may send it
// again WITHOUT a new approval, but only:
//   - the stored text, byte for byte (the agent picks an entry by number and
//     cannot change a letter of it);
//   - to a DM that wrote to us in the last 24 hours;
//   - at most once per entry per person per day (clarifying questions: once
//     per person per day across all templates);
//   - never a "private" entry to someone who is not a contact.
// Nothing enters the base without the owner: he writes it himself, saves a
// draft he already sent, or approves the agent's proposal.

import { normalizeArabic } from './arabic-normalize.ts'
import { newDraftCode, CODE_LENGTH } from './drafts.ts'

type Database = any

export type QaKind = 'answer' | 'clarify'
export type QaAudience = 'all' | 'contacts'

export interface QaEntry {
  id: number
  kind: QaKind
  question: string
  answer: string
  audience: QaAudience
  status: 'active' | 'stopped'
  created_at: number
  approved_by: string
  source: string
  uses: number
}

export interface QaProposal {
  code: string
  kind: QaKind
  question: string
  answer: string
  audience: QaAudience
  status: 'pending' | 'approved' | 'rejected' | 'expired'
  created_at: number
  expires_at: number
  decided_by: string | null
  entry_id: number | null
}

export const DAY_SEC = 24 * 3600

// ---------------------------------------------------------------------------
// Owner commands
// ---------------------------------------------------------------------------

export type QaOwnerCommand =
  | { action: 'add'; kind: 'answer'; audience: QaAudience; question: string; answer: string }
  | { action: 'add'; kind: 'clarify'; audience: 'all'; question: string; answer: string }
  | { action: 'save_draft'; code: string; audience: QaAudience }
  | { action: 'stop'; id: number }
  | { action: 'resume'; id: number }
  | { action: 'list' }

// A keyword the owner may type with or without tashkeel/tatweel.
const MARKS = '[\\u064B-\\u0652\\u0670\\u0640]*'
function kw(word: string): string {
  return [...word].map((ch) => ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + MARKS).join('')
}
const ALT = (...words: string[]) => `(?:${words.map(kw).join('|')})`

const SEP = '\\s*[:：]\\s*'
const PRIVATE = ALT('خاص', 'private')
const ADD_RE = new RegExp(`^\\s*${ALT('جواب', 'answer')}(\\s+${PRIVATE})?${SEP}${ALT('س', 'q')}${SEP}([\\s\\S]+?)\\s+${ALT('ج', 'a')}${SEP}([\\s\\S]*\\S)\\s*$`, 'iu')
const CLARIFY_RE = new RegExp(`^\\s*${ALT('استيضاح', 'clarify')}${SEP}([\\s\\S]*\\S)\\s*$`, 'iu')
const SAVE_RE = new RegExp(`^\\s*${ALT('احفظ', 'save')}(\\s+${PRIVATE})?\\s+([a-z0-9]{${CODE_LENGTH}})\\s*$`, 'iu')
const NUM = '#?([0-9\\u0660-\\u0669]{1,6})'
const STOP_RE = new RegExp(`^\\s*${ALT('أوقف', 'اوقف', 'stop')}\\s+${NUM}\\s*$`, 'iu')
const RESUME_RE = new RegExp(`^\\s*${ALT('فعل', 'resume')}\\s+${NUM}\\s*$`, 'iu')
const LIST_RE = new RegExp(`^\\s*${ALT('الأجوبة', 'الاجوبة', 'answers')}\\s*$`, 'iu')

function toNumber(digits: string): number {
  return Number(digits.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)))
}

export function parseQaOwnerCommand(text: string | null | undefined): QaOwnerCommand | null {
  if (!text) return null
  const t = text.replace(/[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g, '')
  let m = ADD_RE.exec(t)
  if (m) return { action: 'add', kind: 'answer', audience: m[1] ? 'contacts' : 'all', question: m[2].trim(), answer: m[3].trim() }
  m = CLARIFY_RE.exec(t)
  if (m) return { action: 'add', kind: 'clarify', audience: 'all', question: '', answer: m[1].trim() }
  m = SAVE_RE.exec(t)
  if (m) return { action: 'save_draft', code: m[2].toLowerCase(), audience: m[1] ? 'contacts' : 'all' }
  m = STOP_RE.exec(t)
  if (m) return { action: 'stop', id: toNumber(m[1]) }
  m = RESUME_RE.exec(t)
  if (m) return { action: 'resume', id: toNumber(m[1]) }
  if (LIST_RE.test(t)) return { action: 'list' }
  return null
}

// ---------------------------------------------------------------------------
// Matching (the agent decides; this ranks candidates for it)
// ---------------------------------------------------------------------------

export function matchTokens(text: string): string[] {
  return normalizeArabic(text.toLowerCase())
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 2)
}

/** 0..1: share of the query's words found in the entry (question counts double). */
export function scoreEntry(query: string, entry: Pick<QaEntry, 'question' | 'answer'>): number {
  const q = [...new Set(matchTokens(query))]
  if (!q.length) return 0
  const inQuestion = new Set(matchTokens(entry.question))
  const inAnswer = new Set(matchTokens(entry.answer))
  let s = 0
  for (const w of q) s += inQuestion.has(w) ? 2 : inAnswer.has(w) ? 1 : 0
  return s / (2 * q.length)
}

// ---------------------------------------------------------------------------
// The send rule
// ---------------------------------------------------------------------------

export type QaSendVerdict =
  | { ok: true }
  | { ok: false; why: 'unknown_entry' | 'stopped' | 'group' | 'private' | 'no_recent_message' | 'already_sent' }

export function qaSendCheck(opts: {
  entry: QaEntry | null
  chatId: string
  isContact: boolean
  lastInboundTs: number | null
  lastSameSendTs: number | null
  now: number
}): QaSendVerdict {
  const e = opts.entry
  if (!e) return { ok: false, why: 'unknown_entry' }
  if (e.status !== 'active') return { ok: false, why: 'stopped' }
  if (opts.chatId.endsWith('@g.us') || !opts.chatId.includes('@')) return { ok: false, why: 'group' }
  if (e.audience === 'contacts' && !opts.isContact) return { ok: false, why: 'private' }
  if (!opts.lastInboundTs || opts.now - opts.lastInboundTs > DAY_SEC) return { ok: false, why: 'no_recent_message' }
  if (opts.lastSameSendTs && opts.now - opts.lastSameSendTs < DAY_SEC) return { ok: false, why: 'already_sent' }
  return { ok: true }
}

/** Who a search is for: the chat the agent is answering. */
export interface QaViewer { chatId: string; isContact: boolean }

/** May this entry be shown to (and so sent to) this chat? Mirrors qaSendCheck's audience and group rules. */
export function qaVisibleTo(e: Pick<QaEntry, 'audience' | 'status'>, v: QaViewer): boolean {
  if (e.status !== 'active') return false
  if (!v.chatId || v.chatId.endsWith('@g.us') || !v.chatId.includes('@')) return false
  if (e.audience === 'contacts' && !v.isContact) return false
  return true
}

export const QA_REFUSAL: Record<Exclude<QaSendVerdict, { ok: true }>['why'], string> = {
  unknown_entry: 'No approved entry with that id.',
  stopped: 'The owner stopped this entry; it cannot be sent.',
  group: 'Approved answers are sent to direct chats only, not groups.',
  private: 'This entry is private (contacts only) and this chat is not a contact. Use draft_reply instead.',
  no_recent_message: 'This chat has not written in the last 24 hours; approved answers only reply to recent messages. Use draft_reply instead.',
  already_sent: 'Already sent to this person in the last 24 hours (clarifying questions: one per person per day). Use draft_reply if more is needed.',
}

// ---------------------------------------------------------------------------
// Text the owner sees
// ---------------------------------------------------------------------------

export function audienceLabel(a: QaAudience): string {
  return a === 'contacts' ? 'خَاصٌّ بِالمَعَارِفِ' : 'لِلْجَمِيعِ'
}

export function formatEntryLine(e: QaEntry): string {
  const kind = e.kind === 'clarify' ? 'اسْتِيضَاحٌ' : 'جَوَابٌ'
  const state = e.status === 'stopped' ? ' ⏸' : ''
  const q = e.question ? `س: ${e.question.slice(0, 60)} — ` : ''
  return `#${e.id} ${kind} (${audienceLabel(e.audience)})${state}: ${q}ج: ${e.answer.slice(0, 80)}`
}

export function formatProposalPrompt(p: Pick<QaProposal, 'code' | 'kind' | 'question' | 'answer' | 'audience'>): string {
  const lines = [
    `📚 اقْتِرَاحُ ${p.kind === 'clarify' ? 'رِسَالَةِ اسْتِيضَاحٍ' : 'جَوَابٍ'} لِلْقَاعِدَةِ — الرَّمْزُ: ${p.code}`,
    `الجُمْهُورُ: ${audienceLabel(p.audience)}`,
  ]
  if (p.question) lines.push(`السُّؤَالُ: ${p.question}`)
  lines.push(
    '',
    '────────',
    p.answer,
    '────────',
    '',
    'إِذَا وَافَقْتَ، أُرْسِلَ هَذَا النَّصُّ بَعْدَ ذَلِكَ دُونَ أَنْ أَسْأَلَكَ.',
    '👍 = حِفْظٌ    👎 = رَفْضٌ',
    `أَوْ اكْتُبْ: نعم ${p.code}  |  لا ${p.code}  |  تعديل ${p.code}: نَصُّكَ`,
  )
  return lines.join('\n')
}

export function formatSentNotice(e: QaEntry, recipient: string): string {
  return `📤 أُرْسِلَ ${e.kind === 'clarify' ? 'الِاسْتِيضَاحُ' : 'الجَوَابُ'} #${e.id} إِلَى ${recipient}. لِإِيقَافِهِ: أوقف ${e.id}`
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const QA_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS qa_entries (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  kind        TEXT NOT NULL,
  question    TEXT NOT NULL DEFAULT '',
  answer      TEXT NOT NULL,
  audience    TEXT NOT NULL DEFAULT 'all',
  status      TEXT NOT NULL DEFAULT 'active',
  created_at  INTEGER NOT NULL,
  approved_by TEXT NOT NULL,
  source      TEXT NOT NULL,
  uses        INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS qa_sends (
  entry_id INTEGER NOT NULL,
  kind     TEXT NOT NULL,
  chat_id  TEXT NOT NULL,
  ts       INTEGER NOT NULL,
  sent_id  TEXT
);
CREATE INDEX IF NOT EXISTS qa_sends_chat ON qa_sends(chat_id, ts);
CREATE TABLE IF NOT EXISTS qa_proposals (
  code       TEXT PRIMARY KEY,
  kind       TEXT NOT NULL,
  question   TEXT NOT NULL DEFAULT '',
  answer     TEXT NOT NULL,
  audience   TEXT NOT NULL DEFAULT 'all',
  status     TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  decided_by TEXT,
  entry_id   INTEGER
);
CREATE TABLE IF NOT EXISTS qa_prompts (
  prompt_id TEXT PRIMARY KEY,
  code      TEXT NOT NULL REFERENCES qa_proposals(code) ON DELETE CASCADE
);
`

const MAX_ANSWER = 4000

export class QaStore {
  private db: Database
  private now: () => number
  /** Codes used elsewhere (drafts), so an owner's «نعم CODE» is never ambiguous. */
  codeTaken: (code: string) => boolean = () => false

  constructor(db: Database, now: () => number = () => Math.floor(Date.now() / 1000)) {
    this.db = db
    this.now = now
    db.exec(QA_SCHEMA_SQL)
  }

  addEntry(input: { kind: QaKind; question: string; answer: string; audience: QaAudience; approved_by: string; source: string }): QaEntry {
    const answer = input.answer.trim()
    if (!answer) throw new Error('answer is empty')
    if (answer.length > MAX_ANSWER) throw new Error(`answer is too long (max ${MAX_ANSWER} characters)`)
    if (!input.approved_by) throw new Error('an entry needs the approver')
    const audience: QaAudience = input.kind === 'clarify' ? 'all' : input.audience
    const r = this.db.prepare(
      `INSERT INTO qa_entries (kind, question, answer, audience, status, created_at, approved_by, source)
       VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`,
    ).run(input.kind, input.question.trim(), answer, audience, this.now(), input.approved_by, input.source)
    return this.getEntry(Number(r.lastInsertRowid))!
  }

  getEntry(id: number): QaEntry | null {
    return (this.db.prepare(`SELECT * FROM qa_entries WHERE id = ?`).get(id) as QaEntry) ?? null
  }

  setStatus(id: number, status: 'active' | 'stopped'): QaEntry | null {
    this.db.prepare(`UPDATE qa_entries SET status = ? WHERE id = ?`).run(status, id)
    return this.getEntry(id)
  }

  listEntries(opts: { kind?: QaKind; includeStopped?: boolean; limit?: number } = {}): QaEntry[] {
    const where: string[] = []
    const params: any[] = []
    if (opts.kind) { where.push('kind = ?'); params.push(opts.kind) }
    if (!opts.includeStopped) where.push(`status = 'active'`)
    const sql = `SELECT * FROM qa_entries ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT ?`
    return this.db.prepare(sql).all(...params, opts.limit ?? 500) as QaEntry[]
  }

  /**
   * Active entries ranked against the query; an empty query lists them all.
   * With `viewer`, only entries that chat may receive are returned (security
   * fix: contacts-only answers must never reach a non-contact, and approved
   * answers never go to groups). The filter runs before `limit`.
   */
  search(query: string, opts: { kind?: QaKind; limit?: number; viewer?: QaViewer } = {}): Array<QaEntry & { score: number }> {
    const all = this.listEntries({ kind: opts.kind }).filter((e) => !opts.viewer || qaVisibleTo(e, opts.viewer))
    const limit = opts.limit ?? 10
    if (!query.trim()) return all.slice(0, limit).map((e) => ({ ...e, score: 0 }))
    return all
      .map((e) => ({ ...e, score: scoreEntry(query, e) }))
      .filter((e) => e.score > 0)
      .sort((a, b) => b.score - a.score || b.uses - a.uses)
      .slice(0, limit)
  }

  /** Last time this entry (or, for clarifying questions, any of them) went to this chat. */
  lastSameSend(entry: QaEntry, chatId: string): number | null {
    const row = entry.kind === 'clarify'
      ? this.db.prepare(`SELECT MAX(ts) AS ts FROM qa_sends WHERE chat_id = ? AND kind = 'clarify'`).get(chatId)
      : this.db.prepare(`SELECT MAX(ts) AS ts FROM qa_sends WHERE chat_id = ? AND entry_id = ?`).get(chatId, entry.id)
    return (row as any)?.ts ?? null
  }

  recordSend(entry: QaEntry, chatId: string, sentId: string | null): void {
    this.db.prepare(`INSERT INTO qa_sends (entry_id, kind, chat_id, ts, sent_id) VALUES (?, ?, ?, ?, ?)`).run(entry.id, entry.kind, chatId, this.now(), sentId)
    this.db.prepare(`UPDATE qa_entries SET uses = uses + 1 WHERE id = ?`).run(entry.id)
  }

  /** Newest inbound message time in a chat, from the message store. */
  lastInboundTs(chatId: string): number | null {
    try {
      const row = this.db.prepare(`SELECT MAX(ts) AS ts FROM messages WHERE chat_id = ? AND direction = 'in'`).get(chatId) as any
      return row?.ts ?? null
    } catch {
      return null
    }
  }

  /** The message a draft answered: the quoted one, else the last inbound before it. */
  questionForDraft(chatId: string, replyTo: string | null, beforeTs: number): string | null {
    try {
      if (replyTo) {
        const row = this.db.prepare(`SELECT text FROM messages WHERE chat_id = ? AND id = ?`).get(chatId, replyTo) as any
        if (row?.text) return row.text
      }
      const row = this.db.prepare(
        `SELECT text FROM messages WHERE chat_id = ? AND direction = 'in' AND ts <= ? ORDER BY ts DESC LIMIT 1`,
      ).get(chatId, beforeTs) as any
      return row?.text ?? null
    } catch {
      return null
    }
  }

  // --- proposals from the agent -------------------------------------------

  createProposal(input: { kind: QaKind; question: string; answer: string; audience: QaAudience; ttlSec: number }): QaProposal {
    const answer = input.answer.trim()
    if (!answer) throw new Error('answer is empty')
    if (answer.length > MAX_ANSWER) throw new Error(`answer is too long (max ${MAX_ANSWER} characters)`)
    const ts = this.now()
    const code = newDraftCode((c) => !!this.getProposal(c) || this.codeTaken(c))
    const audience: QaAudience = input.kind === 'clarify' ? 'all' : input.audience
    this.db.prepare(
      `INSERT INTO qa_proposals (code, kind, question, answer, audience, status, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`,
    ).run(code, input.kind, input.question.trim(), answer, audience, ts, ts + Math.max(60, input.ttlSec))
    return this.getProposal(code)!
  }

  getProposal(code: string): QaProposal | null {
    return (this.db.prepare(`SELECT * FROM qa_proposals WHERE code = ?`).get(code.toLowerCase()) as QaProposal) ?? null
  }

  addProposalPrompt(code: string, promptId: string): void {
    this.db.prepare(`INSERT OR IGNORE INTO qa_prompts (prompt_id, code) VALUES (?, ?)`).run(promptId, code)
  }

  codeForPrompt(promptId: string): string | null {
    return ((this.db.prepare(`SELECT code FROM qa_prompts WHERE prompt_id = ?`).get(promptId) as any)?.code) ?? null
  }

  /** Atomic decision; approval creates the entry in the same transaction. */
  decideProposal(code: string, decision: 'approve' | 'reject', by: string, editedAnswer?: string):
    { ok: true; proposal: QaProposal; entry: QaEntry | null } | { ok: false; why: 'unknown' | 'expired' | 'already_decided' } {
    const tx = this.db.transaction(() => {
      const ts = this.now()
      const p = this.getProposal(code)
      if (!p) return { ok: false as const, why: 'unknown' as const }
      if (p.status !== 'pending') return { ok: false as const, why: p.status === 'expired' ? 'expired' as const : 'already_decided' as const }
      if (p.expires_at <= ts) {
        this.db.prepare(`UPDATE qa_proposals SET status = 'expired' WHERE code = ?`).run(p.code)
        return { ok: false as const, why: 'expired' as const }
      }
      let entry: QaEntry | null = null
      if (decision === 'approve') {
        entry = this.addEntry({
          kind: p.kind,
          question: p.question,
          answer: editedAnswer?.trim() || p.answer,
          audience: p.audience,
          approved_by: by,
          source: `proposal:${p.code}`,
        })
      }
      this.db.prepare(`UPDATE qa_proposals SET status = ?, decided_by = ?, entry_id = ? WHERE code = ? AND status = 'pending'`)
        .run(decision === 'approve' ? 'approved' : 'rejected', by, entry?.id ?? null, p.code)
      return { ok: true as const, proposal: this.getProposal(p.code)!, entry }
    })
    return tx()
  }

  expireProposals(): number {
    return this.db.prepare(`UPDATE qa_proposals SET status = 'expired' WHERE status = 'pending' AND expires_at <= ?`).run(this.now()).changes
  }
}
