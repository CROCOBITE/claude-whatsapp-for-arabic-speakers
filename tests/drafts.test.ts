import fs from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import Database from 'better-sqlite3'
import {
  parseOwnerCommand,
  reactionDecision,
  classifySelfChat,
  sendAllowed,
  formatDraftPrompt,
  DraftStore,
  AssistantIdRegistry,
  finalText,
  newDraftCode,
  bareUser,
} from '../drafts.ts'

const SELF = ['201000000001@s.whatsapp.net', '99887766@lid']

function store(start = 1_000_000) {
  let t = start
  const s = new DraftStore(new Database(':memory:'), () => t)
  return { s, advance: (sec: number) => { t += sec } }
}

test('owner commands: only the exact command counts', () => {
  assert.deepEqual(parseOwnerCommand('نعم d4k2'), { action: 'approve', code: 'd4k2' })
  assert.deepEqual(parseOwnerCommand('  YES D4K2 '), { action: 'approve', code: 'd4k2' })
  assert.deepEqual(parseOwnerCommand('\u200fنعم\u200e d4k2'), { action: 'approve', code: 'd4k2' })
  assert.deepEqual(parseOwnerCommand('لا d4k2'), { action: 'reject', code: 'd4k2' })
  assert.deepEqual(parseOwnerCommand('تعديل d4k2: وَعَلَيْكُمُ السَّلَامُ'), { action: 'edit', code: 'd4k2', text: 'وَعَلَيْكُمُ السَّلَامُ' })
  // Anything more than the command is not a decision.
  assert.equal(parseOwnerCommand('نعم d4k2 بس غير الكلمة'), null)
  assert.equal(parseOwnerCommand('قال نعم d4k2'), null)
  assert.equal(parseOwnerCommand('نعم'), null)
  assert.equal(parseOwnerCommand('نعم d4k'), null)
  assert.equal(parseOwnerCommand('تعديل d4k2:   '), null)
  // A pasted prompt contains the command line but is not the command.
  const prompt = formatDraftPrompt({ code: 'd4k2', text: 'مرحبا', note: null }, 'أحمد')
  assert.equal(parseOwnerCommand(prompt), null)
})

test('reactions', () => {
  assert.equal(reactionDecision('👍'), 'approve')
  assert.equal(reactionDecision('👍🏽'), 'approve')
  assert.equal(reactionDecision('👎'), 'reject')
  assert.equal(reactionDecision('❤️'), null)
  assert.equal(reactionDecision(''), null)
})

test("the assistant's own message is never the owner", () => {
  const reg = new AssistantIdRegistry()
  reg.remember('BOT-1')
  const base = { fromMe: true, remoteJid: SELF[0], selfJids: SELF, isAssistantId: (id: string) => reg.has(id) }
  assert.equal(classifySelfChat({ ...base, messageId: 'BOT-1' }), 'assistant')
  assert.equal(classifySelfChat({ ...base, messageId: 'PHONE-1' }), 'owner')
  // Self-chat addressed by device JID or by LID.
  assert.equal(classifySelfChat({ ...base, remoteJid: '201000000001:7@s.whatsapp.net', messageId: 'PHONE-2' }), 'owner')
  assert.equal(classifySelfChat({ ...base, remoteJid: '99887766@lid', messageId: 'PHONE-3' }), 'owner')
  // The owner writing to someone else is not a decision channel.
  assert.equal(classifySelfChat({ ...base, remoteJid: '201222222222@s.whatsapp.net', messageId: 'PHONE-4' }), 'not_self_chat')
  // A stranger's message is never fromMe.
  assert.equal(classifySelfChat({ ...base, fromMe: false, messageId: 'X' }), 'not_self_chat')
})

test('assistant ids survive a restart through the store', () => {
  const { s } = store()
  const a = new AssistantIdRegistry(); a.attach(s); a.remember('BOT-9')
  const b = new AssistantIdRegistry(); b.attach(s)
  assert.equal(b.has('BOT-9'), true)
  assert.equal(b.has('PHONE'), false)
})

test('assistant mode: nothing reaches a contact without a permit', () => {
  const permits = new Set(['OK-1'])
  const base = { assistantMode: true, ownerTargets: [...SELF, '201555555555@s.whatsapp.net'], isPermitted: (id: string) => permits.has(id) }
  assert.equal(sendAllowed({ ...base, jid: '201222222222@s.whatsapp.net', messageId: 'RANDOM' }), false)
  assert.equal(sendAllowed({ ...base, jid: '201222222222@s.whatsapp.net', messageId: undefined }), false)
  assert.equal(sendAllowed({ ...base, jid: '120363000000@g.us', messageId: 'RANDOM' }), false)
  assert.equal(sendAllowed({ ...base, jid: '201222222222@s.whatsapp.net', messageId: 'OK-1' }), true)
  // Prompts to the owner (self-chat, second number) stay open.
  assert.equal(sendAllowed({ ...base, jid: SELF[0], messageId: 'P' }), true)
  assert.equal(sendAllowed({ ...base, jid: '201555555555@s.whatsapp.net', messageId: 'P' }), true)
  // Outside assistant mode the guard does nothing.
  assert.equal(sendAllowed({ ...base, assistantMode: false, jid: '201222222222@s.whatsapp.net', messageId: undefined }), true)
})

test('draft lifecycle: approve once, send once', () => {
  const { s } = store()
  const d = s.create({ chat_id: 'c@s.whatsapp.net', text: ' مرحبا ', ttlSec: 3600 })
  assert.equal(d.status, 'pending')
  assert.equal(d.text, 'مرحبا')
  assert.match(d.code, /^[a-z0-9]{4}$/)
  // Not approved → cannot be claimed for sending.
  assert.equal(s.claimForSend(d.code), null)
  const r = s.decide(d.code, 'approve', 'owner@s.whatsapp.net')
  assert.equal(r.ok, true)
  // Second decision loses.
  const r2 = s.decide(d.code, 'reject', 'other@s.whatsapp.net')
  assert.equal(r2.ok, false)
  assert.equal(!r2.ok && r2.why, 'already_decided')
  const claimed = s.claimForSend(d.code)
  assert.ok(claimed)
  assert.equal(claimed!.decided_by, 'owner@s.whatsapp.net')
  assert.equal(s.claimForSend(d.code), null, 'a draft is sent at most once')
})

test('edit replaces the text that is sent', () => {
  const { s } = store()
  const d = s.create({ chat_id: 'c', text: 'نص المساعد', ttlSec: 3600 })
  s.decide(d.code, 'approve', 'owner', 'نص المالك')
  const sent = s.claimForSend(d.code)!
  assert.equal(finalText(sent), 'نص المالك')
})

test('rejected and expired drafts are never sent', () => {
  const { s, advance } = store()
  const a = s.create({ chat_id: 'c', text: 'a', ttlSec: 3600 })
  s.decide(a.code, 'reject', 'owner')
  assert.equal(s.claimForSend(a.code), null)

  const b = s.create({ chat_id: 'c', text: 'b', ttlSec: 3600 })
  advance(3601)
  const r = s.decide(b.code, 'approve', 'owner')
  assert.equal(r.ok, false)
  assert.equal(!r.ok && r.why, 'expired')
  assert.equal(s.get(b.code)!.status, 'expired')
  assert.equal(s.claimForSend(b.code), null)

  const r3 = s.decide('zzzz', 'approve', 'owner')
  assert.equal(!r3.ok && r3.why, 'unknown')
})

test('prompts map back to their draft', () => {
  const { s } = store()
  const d = s.create({ chat_id: 'c', text: 'x', ttlSec: 3600 })
  s.addPrompt(d.code, 'PROMPT-1')
  s.addPrompt(d.code, 'PROMPT-2')
  assert.equal(s.codeForPrompt('PROMPT-2'), d.code)
  assert.equal(s.codeForPrompt('NOPE'), null)
})

test('helpers', () => {
  assert.equal(bareUser('2010:3@s.whatsapp.net'), '2010@s.whatsapp.net')
  assert.equal(bareUser('bad'), null)
  const c = newDraftCode()
  assert.doesNotMatch(c, /[01oli]/)
  assert.throws(() => newDraftCode(() => true))
})

test('send modes: «نص / صوت / كلاهما CODE», «… دائما CODE» remembers, and the prompt asks once', () => {
  assert.deepEqual(parseOwnerCommand('صوت d4k2'), { action: 'send', code: 'd4k2', mode: 'voice', remember: false })
  assert.deepEqual(parseOwnerCommand('صَوْت D4K2'), { action: 'send', code: 'd4k2', mode: 'voice', remember: false })
  assert.deepEqual(parseOwnerCommand('كلاهما d4k2'), { action: 'send', code: 'd4k2', mode: 'both', remember: false })
  assert.deepEqual(parseOwnerCommand('نص دائما d4k2'), { action: 'send', code: 'd4k2', mode: 'text', remember: true })
  assert.deepEqual(parseOwnerCommand('صوت دائماً d4k2'), { action: 'send', code: 'd4k2', mode: 'voice', remember: true })
  assert.deepEqual(parseOwnerCommand('voice always d4k2'), { action: 'send', code: 'd4k2', mode: 'voice', remember: true })
  assert.equal(parseOwnerCommand('صوت d4k2 من فضلك'), null)
  assert.equal(parseOwnerCommand('صوت'), null)
  assert.equal(parseOwnerCommand('دائما d4k2'), null)
  const ask = formatDraftPrompt({ code: 'd4k2', text: 'نَعَمْ', note: null }, 'Sara')
  assert.ok(ask.includes('صوت دائما d4k2'), 'first time: the secretary asks')
  assert.ok(ask.includes('صوت d4k2'))
  assert.ok(!ask.includes('🎤'))
  const saved = formatDraftPrompt({ code: 'd4k2', text: 'نَعَمْ', note: null }, 'Sara', { mode: 'voice', modeFrom: 'مِنْ قَائِمَةِ العائلة', inboundVoice: true })
  assert.ok(!saved.includes('دائما'), 'a saved mode is not asked again')
  assert.ok(saved.includes('العائلة'))
  assert.ok(saved.includes('🎤'))
})

test('tripwire: Salma reads only the approved text, and a failed voice sends nothing', () => {
  const src = fs.readFileSync(new URL('../server.ts', import.meta.url), 'utf8')
  const fn = src.slice(src.indexOf('async function sendApprovedDraft('), src.indexOf('const DECISION_FAIL_TEXT'))
  assert.ok(fn.includes('const body = finalText(draft)'))
  assert.match(fn, /renderKhataba\(body,/)
  const failBlock = fn.slice(fn.indexOf('} catch (err) {'), fn.indexOf('} finally {'))
  assert.ok(failBlock.includes('return'), 'voice failure returns before any send')
  assert.ok(!failBlock.includes('sendMessage'), 'no fall back to text')
  assert.ok(fn.indexOf('renderKhataba(') < fn.indexOf('sock.sendMessage('), 'render happens before the one send')
})

test('list_drafts scoping (security fix): listForChat returns only that chat', () => {
  let t = 1_800_000_000
  const s = new DraftStore(new Database(':memory:'), () => t)
  const a = s.create({ chat_id: 'a@s.whatsapp.net', text: 'secret for A', ttlSec: 3600 })
  s.create({ chat_id: 'b@s.whatsapp.net', text: 'secret for B', ttlSec: 3600 })
  const forA = s.listForChat('a@s.whatsapp.net')
  assert.deepEqual(forA.map((d) => d.code), [a.code])
  assert.ok(forA.every((d) => d.chat_id === 'a@s.whatsapp.net'))
  assert.equal(s.listForChat('a@s.whatsapp.net', 'sent').length, 0)
  assert.equal(s.listForChat('nobody@s.whatsapp.net').length, 0)
})

test('server handlers (security fix): list_drafts and search_qa require a chat and check it', () => {
  const src = fs.readFileSync(new URL('../server.ts', import.meta.url), 'utf8')
  const ld = src.slice(src.indexOf("case 'list_drafts': {"), src.indexOf("case 'reply': {"))
  assert.match(ld, /assertAllowedChat\(chatId\)/); assert.match(ld, /store\.listForChat\(/); assert.ok(!/store\.list\(/.test(ld), 'never all drafts')
  const sq = src.slice(src.indexOf("case 'search_qa': {"), src.indexOf("case 'send_qa_answer': {"))
  assert.match(sq, /viewer: \{ chatId, isContact: isContactChat\(chatId\) \}/); assert.match(sq, /endsWith\('@g\.us'\)/)
  const schema = src.slice(src.indexOf("name: 'list_drafts'"), src.indexOf("name: 'reply'"))
  assert.match(schema, /required: \['chat_id'\]/)
  const qschema = src.slice(src.indexOf("name: 'search_qa'"), src.indexOf("name: 'send_qa_answer'"))
  assert.match(qschema, /required: \['chat_id'\]/)
})
