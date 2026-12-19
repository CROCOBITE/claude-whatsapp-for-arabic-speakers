// Arabic search: normalization (pure) and the normalized FTS index (temp SQLite).

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { normalizeArabic, stripArticle, hasArabic } from '../arabic-normalize.ts'
import { initDb, closeDb, indexMessage, searchMessages } from '../db.ts'

test('normalize: tashkeel, tatweel, hamza forms, alif maqsura, ta marbuta', () => {
  assert.equal(normalizeArabic('كَتَبَ'), 'كتب')
  assert.equal(normalizeArabic('جمـــيل'), 'جميل')
  assert.equal(normalizeArabic('أحمد إبراهيم آمن'), 'احمد ابراهيم امن')
  assert.equal(normalizeArabic('مستشفى'), 'مستشفي')
  assert.equal(normalizeArabic('مدرسة'), 'مدرسه')
  assert.equal(normalizeArabic('سؤال مسائل'), 'سوال مسايل')
})

test('normalize: definite article and fused prefixes, short words kept', () => {
  assert.equal(normalizeArabic('الطالب والكتاب بالقلم للبيت'), 'طالب كتاب قلم بيت')
  assert.equal(stripArticle('الى'), 'الى') // too short to be an article
  assert.equal(stripArticle('الم'), 'الم')
})

test('normalize: Latin text, digits and FTS syntax pass through', () => {
  assert.equal(normalizeArabic('"meeting" OR invoice* 2026'), '"meeting" OR invoice* 2026')
  assert.ok(hasArabic('hello مرحبا'))
  assert.ok(!hasArabic('hello'))
})

test('search: Arabic queries match regardless of tashkeel, hamza and article', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ar-search-'))
  try {
    assert.ok(await initDb(path.join(dir, 'messages.db')))
    const add = (id: string, text: string) => indexMessage({ id, chat_id: 'c@s.whatsapp.net', sender_id: 's', ts: 1700000000, direction: 'in', text })
    add('1', 'كَتَبَ الطَّالِبُ الدَّرْسَ')
    add('2', 'موعد المستشفى غدًا')
    add('3', 'Please send the invoice')
    const ids = (q: string) => searchMessages({ query: q }).map((m: any) => m.id).sort()
    assert.deepEqual(ids('كتب'), ['1'])
    assert.deepEqual(ids('طالب'), ['1'])
    assert.deepEqual(ids('الطالب'), ['1'])
    assert.deepEqual(ids('مستشفي'), ['2'])
    assert.deepEqual(ids('invoices'), ['3']) // English keeps porter stemming
  } finally {
    closeDb()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('search: an existing store is migrated and its old messages become searchable', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ar-migrate-'))
  const file = path.join(dir, 'messages.db')
  try {
    // Simulate a store written by an older version: no text_norm, no Arabic index.
    const Database = (await import('better-sqlite3')).default as any
    const old = new Database(file)
    old.exec(`CREATE TABLE messages (rowid INTEGER PRIMARY KEY, id TEXT NOT NULL, chat_id TEXT NOT NULL, sender_id TEXT, push_name TEXT, ts INTEGER NOT NULL, direction TEXT NOT NULL, text TEXT NOT NULL DEFAULT '', meta TEXT, UNIQUE (chat_id, id))`)
    old.prepare(`INSERT INTO messages (id, chat_id, ts, direction, text) VALUES ('old1', 'c', 1, 'in', 'السَّلَامُ عَلَيْكُمْ')`).run()
    old.close()
    assert.ok(await initDb(file))
    assert.deepEqual(searchMessages({ query: 'سلام' }).map((m: any) => m.id), ['old1'])
    // And new messages keep flowing into both indexes.
    indexMessage({ id: 'new1', chat_id: 'c', ts: 2, direction: 'in', text: 'وعليكم السلام' })
    assert.deepEqual(searchMessages({ query: 'سلام' }).map((m: any) => m.id).sort(), ['new1', 'old1'])
  } finally {
    closeDb()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
