import { test } from 'node:test'
import assert from 'node:assert/strict'
import Database from 'better-sqlite3'
import { parseQaOwnerCommand, scoreEntry, qaSendCheck, QaStore, formatProposalPrompt, DAY_SEC, qaVisibleTo, type QaEntry } from '../qa.ts'
import { parseOwnerCommand } from '../drafts.ts'

function setup(start = 2_000_000) {
  let t = start
  const db = new Database(':memory:')
  db.exec(`CREATE TABLE messages (id TEXT, chat_id TEXT, direction TEXT, ts INTEGER, text TEXT)`)
  const s = new QaStore(db, () => t)
  return { db, s, advance: (sec: number) => { t += sec }, now: () => t }
}

test('owner adds an answer in one message (with or without tashkeel)', () => {
  assert.deepEqual(parseQaOwnerCommand('جواب: س: ما مواعيد العمل؟ ج: من التاسعة إلى الخامسة'), {
    action: 'add', kind: 'answer', audience: 'all', question: 'ما مواعيد العمل؟', answer: 'من التاسعة إلى الخامسة',
  })
  const c = parseQaOwnerCommand('جَوَابٌ خَاصٌّ:\nس: العنوان؟\nج: ١٢ شارع النصر')
  // «جَوَابٌ» has tanween; accepted because marks are optional between letters.
  assert.equal(c?.action, 'add')
  assert.equal((c as any).audience, 'contacts')
  assert.equal((c as any).answer, '١٢ شارع النصر')
  assert.deepEqual(parseQaOwnerCommand('استيضاح: السلام عليكم، ما موضوع رسالتك بالتفصيل؟'), {
    action: 'add', kind: 'clarify', audience: 'all', question: '', answer: 'السلام عليكم، ما موضوع رسالتك بالتفصيل؟',
  })
})

test('owner commands for drafts and entries', () => {
  assert.deepEqual(parseQaOwnerCommand('احفظ d4k2'), { action: 'save_draft', code: 'd4k2', audience: 'all' })
  assert.deepEqual(parseQaOwnerCommand('احفظ خاص d4k2'), { action: 'save_draft', code: 'd4k2', audience: 'contacts' })
  assert.deepEqual(parseQaOwnerCommand('أوقف 12'), { action: 'stop', id: 12 })
  assert.deepEqual(parseQaOwnerCommand('اوقف #١٢'), { action: 'stop', id: 12 })
  assert.deepEqual(parseQaOwnerCommand('فعّل 12'), { action: 'resume', id: 12 })
  assert.deepEqual(parseQaOwnerCommand('الأجوبة'), { action: 'list' })
  assert.equal(parseQaOwnerCommand('جواب بدون شكل'), null)
  assert.equal(parseQaOwnerCommand('أوقف السيارة'), null)
  assert.equal(parseQaOwnerCommand('شكرا'), null)
})

test('a pasted proposal prompt is not a command of any kind', () => {
  const prompt = formatProposalPrompt({ code: 'k7m3', kind: 'answer', question: 'س', answer: 'ج: نص', audience: 'all' })
  assert.equal(parseQaOwnerCommand(prompt), null)
  assert.equal(parseOwnerCommand(prompt), null)
})

test('matching ignores tashkeel and the article', () => {
  const e = { question: 'ما مواعيد العمل في المكتب؟', answer: 'من التاسعة صباحا' }
  assert.ok(scoreEntry('مَوَاعِيدُ العَمَلِ', e) >= 0.9)
  assert.ok(scoreEntry('مواعيد', e) > scoreEntry('صباحا', e))
  assert.equal(scoreEntry('سعر السيارة', e), 0)
})

const entry = (over: Partial<QaEntry> = {}): QaEntry => ({
  id: 1, kind: 'answer', question: 'q', answer: 'a', audience: 'all', status: 'active',
  created_at: 0, approved_by: 'owner', source: 'owner', uses: 0, ...over,
})

test('the send rule', () => {
  const now = 10 * DAY_SEC
  const base = { entry: entry(), chatId: 'x@s.whatsapp.net', isContact: false, lastInboundTs: now - 60, lastSameSendTs: null, now }
  assert.deepEqual(qaSendCheck(base), { ok: true })
  assert.deepEqual(qaSendCheck({ ...base, entry: null }), { ok: false, why: 'unknown_entry' })
  assert.deepEqual(qaSendCheck({ ...base, entry: entry({ status: 'stopped' }) }), { ok: false, why: 'stopped' })
  assert.deepEqual(qaSendCheck({ ...base, chatId: '1203@g.us' }), { ok: false, why: 'group' })
  assert.deepEqual(qaSendCheck({ ...base, entry: entry({ audience: 'contacts' }) }), { ok: false, why: 'private' })
  assert.deepEqual(qaSendCheck({ ...base, entry: entry({ audience: 'contacts' }), isContact: true }), { ok: true })
  assert.deepEqual(qaSendCheck({ ...base, lastInboundTs: null }), { ok: false, why: 'no_recent_message' })
  assert.deepEqual(qaSendCheck({ ...base, lastInboundTs: now - DAY_SEC - 1 }), { ok: false, why: 'no_recent_message' })
  assert.deepEqual(qaSendCheck({ ...base, lastSameSendTs: now - 3600 }), { ok: false, why: 'already_sent' })
  assert.deepEqual(qaSendCheck({ ...base, lastSameSendTs: now - DAY_SEC }), { ok: true })
})

test('store: entries, search, stop, once-per-day bookkeeping', () => {
  const { s, db, now, advance } = setup()
  const a = s.addEntry({ kind: 'answer', question: 'ما مواعيد العمل؟', answer: 'من ٩ إلى ٥', audience: 'all', approved_by: 'self', source: 'owner' })
  const c1 = s.addEntry({ kind: 'clarify', question: '', answer: 'ما موضوع رسالتك؟', audience: 'contacts', approved_by: 'self', source: 'owner' })
  const c2 = s.addEntry({ kind: 'clarify', question: '', answer: 'هل يمكنك التفصيل؟', audience: 'all', approved_by: 'self', source: 'owner' })
  assert.equal(c1.audience, 'all', 'clarifying questions are for everyone')
  assert.throws(() => s.addEntry({ kind: 'answer', question: '', answer: '  ', audience: 'all', approved_by: 'x', source: 'x' }))
  assert.throws(() => s.addEntry({ kind: 'answer', question: '', answer: 'x', audience: 'all', approved_by: '', source: 'x' }))

  assert.equal(s.search('مَوَاعِيد')[0].id, a.id)
  assert.equal(s.search('', { kind: 'clarify' }).length, 2)

  db.prepare(`INSERT INTO messages VALUES ('m1','chat@s.whatsapp.net','in',?, 'سؤال')`).run(now() - 10)
  assert.equal(s.lastInboundTs('chat@s.whatsapp.net'), now() - 10)
  assert.equal(s.lastInboundTs('other'), null)

  s.recordSend(c1, 'chat@s.whatsapp.net', 'S1')
  // Any clarifying template counts for the once-a-day rule…
  assert.equal(s.lastSameSend(c2, 'chat@s.whatsapp.net'), now())
  // …answers are counted per entry.
  assert.equal(s.lastSameSend(a, 'chat@s.whatsapp.net'), null)
  assert.equal(s.getEntry(c1.id)!.uses, 1)

  s.setStatus(a.id, 'stopped')
  assert.equal(s.search('مواعيد').length, 0)
  assert.equal(s.listEntries({ includeStopped: true }).length, 3)
  advance(1)
})

test('proposals: nothing enters the base without the owner', () => {
  const { s, advance } = setup()
  const p = s.createProposal({ kind: 'answer', question: 'السعر؟', answer: '١٠٠ جنيه', audience: 'all', ttlSec: 3600 })
  assert.equal(s.listEntries().length, 0)
  s.addProposalPrompt(p.code, 'PR-1')
  assert.equal(s.codeForPrompt('PR-1'), p.code)

  const r = s.decideProposal(p.code, 'approve', 'self', '١٢٠ جنيه')
  assert.ok(r.ok)
  assert.equal(r.ok && r.entry!.answer, '١٢٠ جنيه')
  assert.equal(r.ok && r.entry!.approved_by, 'self')
  const again = s.decideProposal(p.code, 'approve', 'self')
  assert.equal(!again.ok && again.why, 'already_decided')
  assert.equal(s.listEntries().length, 1)

  const q = s.createProposal({ kind: 'answer', question: '', answer: 'x', audience: 'all', ttlSec: 3600 })
  s.decideProposal(q.code, 'reject', 'self')
  assert.equal(s.listEntries().length, 1)

  const late = s.createProposal({ kind: 'answer', question: '', answer: 'y', audience: 'all', ttlSec: 3600 })
  advance(3601)
  const lr = s.decideProposal(late.code, 'approve', 'self')
  assert.equal(!lr.ok && lr.why, 'expired')
  assert.equal(s.listEntries().length, 1)
})

test('proposal codes never collide with draft codes', () => {
  const { s } = setup()
  const taken = new Set<string>()
  s.codeTaken = (c) => taken.has(c)
  for (let i = 0; i < 50; i++) {
    const p = s.createProposal({ kind: 'answer', question: '', answer: 'x', audience: 'all', ttlSec: 3600 })
    assert.ok(!taken.has(p.code))
    taken.add(p.code)
  }
})

test('saving a sent draft finds the question it answered', () => {
  const { s, db, now } = setup()
  db.prepare(`INSERT INTO messages VALUES ('q1','c','in',?, 'كم السعر؟')`).run(now() - 100)
  db.prepare(`INSERT INTO messages VALUES ('q2','c','in',?, 'وهل يوجد توصيل؟')`).run(now() - 50)
  assert.equal(s.questionForDraft('c', 'q1', now()), 'كم السعر؟')
  assert.equal(s.questionForDraft('c', null, now()), 'وهل يوجد توصيل؟')
  assert.equal(s.questionForDraft('c', null, now() - 75), 'كم السعر؟')
})

test('tripwire — an approved answer is sent verbatim, never with agent text', async () => {
  const fs = await import('node:fs')
  const src = fs.readFileSync(new URL('../server.ts', import.meta.url), 'utf8')
  const slice = (start: string, end: string) => {
    const i = src.indexOf(start); assert.ok(i >= 0, start)
    const j = src.indexOf(end, i); assert.ok(j > i, end)
    return src.slice(i, j)
  }
  const fn = slice('async function sendQaEntry(', '\n}\n')
  assert.match(fn, /sock\.sendMessage\(chatId, \{ text: e\.answer \}/)
  assert.equal(fn.split('sock.sendMessage(').length - 1, 1)
  assert.match(fn, /qaSendCheck\(/)
  const tool = slice("case 'send_qa_answer': {", '\n    }\n')
  assert.ok(!/args as any\)\.(text|answer)/.test(tool), 'send_qa_answer must not take text from the agent')
})

test('search_qa audience (security fix): contacts-only entries never reach a non-contact, nothing for groups', () => {
  const s = new QaStore(new Database(':memory:'), () => 1_800_000_000)
  const pub = s.addEntry({ kind: 'answer', question: 'opening hours', answer: 'We open at 9', audience: 'all', approved_by: 'o', source: 'owner' })
  const priv = s.addEntry({ kind: 'answer', question: 'opening hours family', answer: 'Home address is …', audience: 'contacts', approved_by: 'o', source: 'owner' })
  const ids = (r: Array<{ id: number }>) => r.map((e) => e.id).sort()
  assert.deepEqual(ids(s.search('opening hours', { viewer: { chatId: '2010@s.whatsapp.net', isContact: false } })), [pub.id])
  assert.deepEqual(ids(s.search('opening hours', { viewer: { chatId: '2010@s.whatsapp.net', isContact: true } })), [pub.id, priv.id].sort())
  assert.deepEqual(s.search('opening hours', { viewer: { chatId: '1203@g.us', isContact: true } }), [], 'approved answers never go to groups')
  assert.deepEqual(s.search('', { viewer: { chatId: '2010@s.whatsapp.net', isContact: false } }).map((e) => e.id), [pub.id], 'an empty query lists only what this chat may get')
  // the filter runs before the limit: a private entry ranked first cannot crowd out a public one
  assert.deepEqual(ids(s.search('opening hours family', { limit: 1, viewer: { chatId: '2010@s.whatsapp.net', isContact: false } })), [pub.id])
  assert.equal(qaVisibleTo({ audience: 'all', status: 'stopped' } as any, { chatId: 'a@s.whatsapp.net', isContact: true }), false)
  assert.equal(qaVisibleTo({ audience: 'all', status: 'active' } as any, { chatId: '', isContact: true }), false)
})
