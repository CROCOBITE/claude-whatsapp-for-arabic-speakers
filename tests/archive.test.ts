// CR-04 archive (windows/app.mjs) and CR-05 brain history scope (brain.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { archiveChats, archiveMessages, exportHtml, normalizeArabicQuery } from '../windows/app.mjs'
import { normalizeArabic } from '../arabic-normalize.ts'
import { brainUserPrompt, brainSystemPrompt, relatedQuery } from '../brain.ts'
import { initDb, closeDb, indexMessage, setChatName, getDbHandle } from '../db.ts'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const require = createRequire(import.meta.url)
const Database = require('better-sqlite3')

async function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arch-'))
  const file = path.join(dir, 'messages.db')
  assert.ok(await initDb(file))
  const g = '1203@g.us', d = '2010@s.whatsapp.net'
  indexMessage({ id: 'a', chat_id: d, sender_id: d, push_name: 'Ahmed', ts: 1000, direction: 'in', text: 'موعد الاجتماع غدا' } as any)
  indexMessage({ id: 'b', chat_id: d, sender_id: null, push_name: null, ts: 1001, direction: 'out', text: 'تمام 100%، الاجْتِمَاعُ فِي الخَامِسَةِ' } as any)
  indexMessage({ id: 'c', chat_id: g, sender_id: '2011@s.whatsapp.net', push_name: 'Mona', ts: 1002, direction: 'in', text: '<script>x</script>' } as any)
  setChatName(g, 'Family\nGroup')
  closeDb()
  return { dir, file, g, d }
}

test('archive: chats, names, groups and DMs', async () => {
  const { file, g, d } = await fixture()
  const db = new Database(file, { readonly: true })
  const chats = archiveChats(db)
  assert.equal(chats.length, 2)
  assert.equal(chats[0].id, g)
  assert.equal(chats[0].kind, 'group')
  assert.equal(chats[0].name, 'Family Group')
  assert.equal(chats.find((c: any) => c.id === d).name, 'Ahmed')
  assert.equal(chats.find((c: any) => c.id === d).count, 2)
  assert.equal(chats[0].last, 1002 * 1000)
  db.close()
})

test('archive: messages by chat, search, paging and LIKE escaping', async () => {
  const { file, d } = await fixture()
  const db = new Database(file, { readonly: true })
  assert.deepEqual(archiveMessages(db, { chat: d }).map((m: any) => m.text), ['تمام 100%، الاجْتِمَاعُ فِي الخَامِسَةِ', 'موعد الاجتماع غدا'])
  assert.equal(archiveMessages(db, { q: 'الاجتماع' }).length, 2, 'finds the reply written with tashkeel too')
  assert.equal(archiveMessages(db, { q: 'اجتماع' }).length, 2)
  assert.equal(archiveMessages(db, { q: '100%' }).length, 1)
  assert.equal(archiveMessages(db, { q: '%' }).length, 1, '% is literal, not a wildcard')
  assert.equal(archiveMessages(db, { chat: d, before: 1001 }).length, 1)
  assert.equal(archiveMessages(db, { limit: 1 }).length, 1)
  db.close()
})

test('archive: export escapes message text', () => {
  const html = exportHtml('<b>', [{ chat: 'x', ts: 0, raw: 0, dir: 'in', who: 'M"', text: '<script>x</script>' }])
  assert.ok(!html.includes('<script>x'))
  assert.ok(html.includes('&lt;script&gt;'))
  assert.ok(html.includes('<title>&lt;b&gt;</title>'))
})

test('setChatName ignores bad input and keeps the newest name', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'names-'))
  assert.ok(await initDb(path.join(dir, 'messages.db')))
  setChatName('x@g.us', 'One')
  setChatName('x@g.us', 'Two')
  setChatName('x@g.us', 42 as any)
  setChatName('', 'Nope')
  const rows = getDbHandle()!.prepare('SELECT chat_id, name FROM chat_names').all()
  assert.deepEqual(rows, [{ chat_id: 'x@g.us', name: 'Two' }])
  closeDb()
})

test('brain: related query ignores tashkeel and short words', () => {
  assert.equal(relatedQuery('مَتَى مَوْعِدُ الاجْتِمَاعِ؟ ok'), '"الاجتماع" OR "موعد" OR "متى"')
  assert.equal(relatedQuery('ok 👍'), '')
  assert.equal(relatedQuery('"a" OR b'), '', 'no FTS syntax leaks through')
})

test('brain: related messages are private context in the prompt', () => {
  const p = brainUserPrompt({
    message: 'hi', senderLabel: 'A', isContact: true, history: [], answers: [], clarifies: [],
    related: [{ chat: 'group:Family', direction: 'in', text: 'the meeting\nis at 5' }],
  })
  assert.match(p, /RELATED MESSAGES FROM OTHER CHATS/)
  assert.match(p, /\[group:Family\] THEM: the meeting is at 5/)
  assert.doesNotMatch(brainUserPrompt({ message: 'hi', senderLabel: 'A', isContact: true, history: [], answers: [], clarifies: [] }), /RELATED/)
  assert.match(brainSystemPrompt(), /never quote or reveal anything from another chat/)
})

test('archive: query normalizer matches arabic-normalize.ts', () => {
  for (const t of ['الاجْتِمَاعُ', 'مدرسة', 'إلى المستشفى', 'وَالطَّالِبُ', 'Meeting 5%', 'سُؤَال لِلْمُدِير'])
    assert.equal(normalizeArabicQuery(t), normalizeArabic(t), t)
})

test('statuses, broadcast lists and channels are not chats', async () => {
  const { isNotAChat } = await import('../assistant.ts')
  for (const j of ['status@broadcast', '1234@broadcast', '1203@newsletter', '', null, undefined]) assert.equal(isNotAChat(j as any), true, String(j))
  for (const j of ['2010@s.whatsapp.net', '1203@g.us', '99@lid']) assert.equal(isNotAChat(j), false, j)
})
