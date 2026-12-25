// CR-14: the screen's archive tab (7 days, PIN to open, PIN again per chat)
// and the inbox refill after a restart.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { initDb, closeDb, indexMessage, getDbHandle } from '../db.ts'
import { ArchiveView, ArchiveLock, ARCHIVE_IDLE_MS } from '../tv-archive.ts'
import { TvFeed, tvHandler, tvPage, whenLabel, pinPage, screenCookie } from '../tv.ts'

const NOW = Date.UTC(2026, 11, 23, 12, 0) / 1000 // seconds
const DAY = 86_400

async function store() {
  closeDb()
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arch-'))
  assert.ok(await initDb(path.join(dir, 'm.db')))
  let n = 0
  const add = (chat: string, ago: number, dir: 'in' | 'out', text: string, push: string | null = 'Sara') =>
    indexMessage({ id: `m${n++}`, chat_id: chat, sender_id: dir === 'in' ? chat : null, push_name: dir === 'in' ? push : null, ts: NOW - ago, direction: dir, text })
  add('201001234567@s.whatsapp.net', 3600, 'in', 'هَلْ نُؤَجِّلُ المَوْعِدَ إِلَى الخَمِيسِ؟', 'Um Khalid')
  add('201001234567@s.whatsapp.net', 1800, 'out', 'نعم، الخميس أفضل')
  add('201001234567@s.whatsapp.net', 2 * DAY, 'in', 'السلام عليكم', 'Um Khalid')
  add('201112223334@s.whatsapp.net', 3 * DAY, 'in', 'invoice for December', 'Mohamed')
  add('201112223334@s.whatsapp.net', 3 * DAY - 60, 'in', '[message received]', 'Mohamed')
  add('120363000000000001@g.us', 600, 'in', 'اجتماع العائلة الجمعة', 'Ali')
  add('status@broadcast', 500, 'in', 'my status', 'Ali')
  add('201009998887@s.whatsapp.net', 9 * DAY, 'in', 'old message from last month', 'Old')
  return new ArchiveView({ db: () => getDbHandle() as any, name: (id, p) => p || id.split('@')[0], now: () => NOW })
}

test('archive view: last 7 days only, newest first, no status or placeholders', async () => {
  const v = await store()
  const chats = v.chats()
  assert.deepEqual(chats.map((c) => c.chatId.split('@')[0]), ['120363000000000001', '201001234567', '201112223334'])
  assert.equal(chats[1].lastOut, true); assert.equal(chats[1].lastText, 'نعم، الخميس أفضل')
  assert.equal(chats[0].kind, 'group')
  assert.equal(chats[2].lastText, '', 'the [message received] stand-in is hidden')
  const msgs = v.messages('201001234567@s.whatsapp.net')
  assert.deepEqual(msgs.map((m) => m.out), [false, false, true], 'oldest first')
  assert.equal(msgs[2].who, 'أَنْتَ')
  assert.deepEqual(v.messages('201009998887@s.whatsapp.net'), [], 'older than 7 days')
  assert.deepEqual(v.messages('status@broadcast'), [])
})

test('archive view: Arabic search ignores tashkeel; English search; 7-day window', async () => {
  const v = await store()
  assert.equal(v.search('الموعد').length, 1, 'plain letters find the voweled text')
  assert.equal(v.search('الخَمِيس').length, 2)
  assert.equal(v.search('invoice')[0].who, 'Mohamed')
  assert.deepEqual(v.search('old message'), [], 'older than 7 days')
  assert.deepEqual(v.search('"*()'), [], 'FTS syntax cannot break the query')
})

test('archive view: refill rows, with answered status and groups apart', async () => {
  const v = await store()
  const r = v.recent()
  assert.equal(r.inbox.length, 3)
  assert.equal(r.inbox[0].answered, true, 'a later reply marks it answered')
  assert.equal(r.inbox[2].answered, false)
  assert.equal(r.groups.length, 1); assert.equal(r.groups[0].who, 'Ali')
  closeDb()
})

test('feed seed: fills empty lists, counts today, keeps live rows', () => {
  const t = NOW * 1000
  const f = new TvFeed({ tz: 'UTC', now: () => t })
  f.seed({ inbox: [{ chatId: 'a', name: 'Sara', text: 'hi', ts: NOW - 60, answered: true }, { chatId: 'b', name: 'Ali', text: 'old', ts: NOW - 2 * DAY, answered: false }], groups: [{ chatId: 'g', name: 'Family', who: 'Ali', text: 'x', ts: NOW - 30 }] })
  const s = f.snapshot()
  assert.equal(s.inbox.length, 2); assert.equal(s.inbox[0].status, 'answered')
  assert.equal(s.stats.today, 1, 'only today counts')
  assert.equal(s.inbox[0].time, '11:59'); assert.match(s.inbox[1].time, /^الاثْنَيْنِ 12:00$/)
  assert.equal(s.groups.length, 1)
  const g = new TvFeed({ tz: 'UTC', now: () => t })
  g.inbound({ chatId: 'z', name: 'Live', text: 'now', level: 1 })
  g.seed({ inbox: [{ chatId: 'a', name: 'Sara', text: 'hi', ts: NOW - 60, answered: false }], groups: [] })
  assert.equal(g.snapshot().inbox.length, 1, 'never mixed into a live inbox')
  assert.equal(whenLabel(t, t, 'UTC'), '12:00')
})

test('archive lock: PIN to open, PIN again per chat, 2-minute idle, lockout', () => {
  let t = 0
  const l = new ArchiveLock({ pin: () => '482913', now: () => t })
  assert.deepEqual(l.open('000000', ['a', 'b']), { ok: false, error: 'pin' })
  const r = l.open('482913', ['a', 'b']); assert.ok(r.ok)
  const tk = (r as any).value
  assert.deepEqual(l.chat(tk, 1, ''), { ok: false, error: 'pin' }, 'the ticket alone does not open a chat')
  assert.deepEqual(l.chat(tk, 1, '482913'), { ok: true, value: 'b' })
  assert.deepEqual(l.chat(tk, 5, '482913'), { ok: false, error: 'expired' })
  t += ARCHIVE_IDLE_MS + 1
  assert.equal(l.touch(tk), null, 'locks after 2 idle minutes')
  assert.deepEqual(l.chat(tk, 0, '482913'), { ok: false, error: 'expired' })
  for (let i = 0; i < 4; i++) l.open('111111', [])
  const locked = l.open('111111', [])
  assert.equal(locked.ok, false); assert.equal((locked as any).error, 'locked'); assert.equal((locked as any).minutes, 15)
  assert.equal(l.open('482913', []).ok, false, 'even the right PIN waits')
  t += 15 * 60_000 + 1
  assert.equal(l.open('482913', []).ok, true)
  const none = new ArchiveLock({ pin: () => '' })
  assert.equal(none.open('', []).ok, false, 'no PIN file, no archive')
})

test('screen: archive routes need the link, the PIN, and stay closed in privacy mode', async () => {
  const v = await store()
  const token = 'T'.repeat(24)
  const f = new TvFeed({ tz: 'UTC' })
  let privacy = false
  const lines: string[] = []
  const server = http.createServer(tvHandler({ token, snapshot: () => f.snapshot(), log: (s) => lines.push(s), archive: { view: v, lock: new ArchiveLock({ pin: () => '482913' }), privacy: () => privacy, tz: 'UTC' } }))
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const port = (server.address() as any).port
  const get = async (p: string, h: Record<string, string> = {}) => { const r = await fetch(`http://127.0.0.1:${port}${p}`, { headers: h }); const t = await r.text(); let j: any = null; try { j = JSON.parse(t) } catch {} return { status: r.status, j, t } }
  const C = { cookie: `tvk=${token}` }
  try {
    assert.equal((await get('/tv/archive/open', { 'x-salma-pin': '482913' })).status, 403, 'no link, nothing')
    assert.equal((await get(`/tv/archive/open?p=482913&k=${token}`)).status, 403, 'security fix: no key or PIN in the URL')
    assert.equal((await get('/tv/archive/open?p=482913', C)).status, 401, 'a PIN in the URL is ignored')
    assert.equal((await get('/tv/archive/open', { ...C, 'x-salma-pin': '000000' })).status, 401)
    const o = await get('/tv/archive/open', { ...C, 'x-salma-pin': '482913' })
    assert.equal(o.status, 200); assert.equal(o.j.chats.length, 3)
    assert.ok(!o.t.includes('@'), 'no chat ids leave the PC')
    assert.ok(!o.t.includes('201001234567') && !o.t.includes('201112223334'), 'phone numbers are masked')
    const T = { ...C, 'x-salma-archive': o.j.t }
    const i = o.j.chats.findIndex((c: any) => c.name === 'Um Khalid')
    assert.equal((await get(`/tv/archive/chat?i=${i}`, T)).status, 401, 'PIN again for the chat')
    assert.equal((await get(`/tv/archive/chat?t=${o.j.t}&i=${i}&p=482913`, C)).status, 401, 'a ticket and PIN in the URL are ignored')
    const c = await get(`/tv/archive/chat?i=${i}`, { ...T, 'x-salma-pin': '482913' })
    assert.equal(c.status, 200); assert.equal(c.j.msgs.length, 3); assert.equal(c.j.name, 'Um Khalid')
    const s = await get(`/tv/archive/search?q=${encodeURIComponent('invoice')}`, T)
    assert.equal(s.j.results.length, 1)
    const c2 = await get(`/tv/archive/chat?i=${s.j.results[0].i}`, { ...T, 'x-salma-pin': '482913' })
    assert.equal(c2.j.msgs[0].text, 'invoice for December', 'a search hit opens its chat')
    privacy = true
    assert.equal((await get('/tv/archive/list', T)).status, 403)
    privacy = false
    assert.equal((await get('/tv/archive/list', T)).status, 401, 'privacy mode closed every ticket')
    assert.ok(lines.every((l) => !l.includes('482913') && !l.includes('invoice')), 'no PIN or content in the log')
  } finally { server.close(); closeDb() }
})

test('screen page: archive tab, PIN box, no form posts', () => {
  const html = tvPage({})
  assert.match(html, /data-v="arch"/)
  assert.match(html, /id="apin"[^>]*type="password"[^>]*inputmode="numeric"/)
  assert.ok(!/<form/.test(html))
  const js = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'))
  assert.doesNotThrow(() => new Function(js))
  assert.ok(!/=>|`|\blet\s|\bconst\s/.test(js.replace(/'(?:[^'\\]|\\.)*'/g, "''")), 'ES5 for old TVs and iPhones')
})

test('screen page: a tasks tab that reads the extension feed and only copies (B6 without the Web Store)', () => {
  const html = tvPage({})
  assert.match(html, /data-v="tasks"/); assert.match(html, /id="tlist"/)
  assert.match(html, /'ext\/tasks\?_='/)
  const js = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'))
  assert.doesNotThrow(() => new Function(js))
  assert.ok(!/=>|`|\blet\s|\bconst\s/.test(js.replace(/'(?:[^'\\]|\\.)*'/g, "''")), 'still ES5')
})

test('screen page script: no key, PIN or archive ticket ever goes into a URL (security fix)', () => {
  const html = tvPage({})
  const js = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'))
  assert.ok(!/[?&]k=/.test(js), 'no ?k=')
  assert.ok(!/[?&]p=/.test(js), 'no PIN in a URL')
  assert.ok(!/[?&]t=' \+ encodeURIComponent\(aT\)/.test(js), 'no archive ticket in a URL')
  assert.match(js, /setRequestHeader\('X-Salma-Archive', aT\)/)
  assert.match(js, /setRequestHeader\('X-Salma-Pin', pin\)/)
  const pinHtml = pinPage({})
  assert.ok(!/\/pin\?p=/.test(pinHtml)); assert.match(pinHtml, /setRequestHeader\('X-Salma-Pin', p\)/)
})

test('screen cookie: HttpOnly and Strict always; Secure only behind HTTPS (B5)', () => {
  const lan = screenCookie('abc', { headers: {} })
  assert.match(lan, /^tvk=abc; Path=\/; Max-Age=31536000; HttpOnly; SameSite=Strict$/)
  assert.match(screenCookie('abc', { headers: { 'x-forwarded-proto': 'https' } }), /; Secure$/)
})

test('CR-19 screen: light mode layer, theme and read-aloud buttons that never switch the view', () => {
  const html = tvPage({})
  assert.match(html, /html\.light #stage\{color:#0f172a\}/)
  assert.match(html, /id="theme"/); assert.match(html, /id="say"/)
  const js = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'))
  assert.match(js, /localStorage\.setItem\('salma-theme'/)
  assert.match(js, /if \(bs\[i\]\.getAttribute\('data-v'\)\) bs\[i\]\.onclick/, 'only section buttons switch the view')
  assert.match(js, /new SpeechSynthesisUtterance/); assert.match(js, /last && last\.privacy/, 'read-aloud respects privacy mode')
  assert.match(js, /\(light \? ' light' : ''\)/, 'the phone/landscape layout keeps the theme')
  assert.doesNotThrow(() => new Function(js))
})
