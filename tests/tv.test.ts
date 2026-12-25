import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import fs from 'node:fs'
import { TvFeed, maskLabel, tvPage, tvHandler, tokenOk, newTvToken, reasonLabels, newTvPin, cookieToken, pinPage, speechScript, TvSpeech, TEST_TONE_WAV } from '../tv.ts'
import { parseAssistantOwnerCommand, passiveKind } from '../assistant.ts'

function clock(start = Date.UTC(2026, 11, 20, 8, 0)) {
  let t = start
  return { now: () => t, advance: (ms: number) => { t += ms } }
}

test('feed: inbox, drafts, sent and counts', () => {
  const c = clock()
  const f = new TvFeed({ tz: 'UTC', now: c.now })
  f.inbound({ chatId: 'a@s', name: 'Um Khalid (201001234567)', text: 'هل نؤجل الموعد؟', level: 1 })
  f.inbound({ chatId: 'b@s', name: 'Mohamed', text: 'ضروري', level: 3 })
  f.draftProposed({ code: 'd4k2', chatId: 'a@s', name: 'Um Khalid (201001234567)', text: 'نَعَمْ' })
  let s = f.snapshot()
  assert.equal(s.inbox.length, 2)
  assert.equal(s.inbox[0].name, 'Mohamed', 'newest first')
  assert.equal(s.inbox[1].status, 'draft')
  assert.equal(s.draft?.code, 'd4k2')
  assert.equal(s.draft?.inbound, 'هل نؤجل الموعد؟', 'the draft shows the message it answers')
  assert.deepEqual(s.stats, { urgent: 1, drafts: 1, answered: 0, today: 2 })
  assert.equal(s.inbox[0].time, '08:00')
  f.sent({ chatId: 'a@s', name: 'Um Khalid', how: 'draft', text: 'نَعَمْ' })
  f.draftClosed('d4k2')
  s = f.snapshot()
  assert.equal(s.draft, null)
  assert.equal(s.stats.answered, 1)
  assert.equal(s.inbox[1].status, 'answered')
  c.advance(24 * 3600_000)
  assert.deepEqual(f.snapshot().stats, { urgent: 0, drafts: 0, answered: 0, today: 0 }, 'counts start again each day')
})

test('feed: drafts the store no longer holds as pending drop off', () => {
  const f = new TvFeed()
  f.draftProposed({ code: 'aaaa', chatId: 'a', name: 'A', text: 'x' })
  f.draftProposed({ code: 'bbbb', chatId: 'b', name: 'B', text: 'y' })
  const s = f.snapshot((code) => code === 'bbbb')
  assert.equal(s.draft?.code, 'bbbb')
  assert.equal(s.pendingDrafts, 1)
})

test('feed: urgent takeover and reading strip expire', () => {
  const c = clock()
  const f = new TvFeed({ now: c.now, urgentMs: 60_000 })
  f.urgent({ name: 'Mohamed', text: 'ضروري', reasons: ['words:ضروري', 'vip'] })
  f.reading('نص', 10_000)
  let s = f.snapshot()
  assert.deepEqual(s.urgent?.reasons, ['«ضروري»', 'مِنَ المُهِمِّينَ'])
  assert.equal(s.reading?.text, 'نص')
  c.advance(30_000)
  s = f.snapshot()
  assert.ok(s.urgent)
  assert.equal(s.reading, null)
  c.advance(31_000)
  assert.equal(f.snapshot().urgent, null)
})

test('privacy mode: no message text leaves the feed; numbers are always masked', () => {
  const f = new TvFeed()
  f.inbound({ chatId: 'a', name: 'Sara (201001234567)', text: 'سر', level: 2 })
  f.draftProposed({ code: 'cccc', chatId: 'a', name: 'Sara (201001234567)', text: 'رد خاص' })
  f.urgent({ name: 'Sara', text: 'سر عاجل', reasons: [] })
  f.sent({ chatId: 'a', name: 'Sara', how: 'qa', text: 'جواب' })
  f.reading('سر مقروء', 5000)
  const open = JSON.stringify(f.snapshot())
  assert.ok(!open.includes('201001234567'), 'full phone number never shown')
  assert.ok(open.includes('سر'))
  f.setPrivacy(true)
  const hidden = JSON.stringify(f.snapshot())
  for (const secret of ['سر', 'رد خاص', 'جواب', 'سر عاجل', 'سر مقروء']) assert.ok(!hidden.includes(secret), `"${secret}" hidden`)
  assert.equal(maskLabel('+20 100 123 4567'), '\u2066+2010•••567\u2069')
  assert.equal(maskLabel('Sara'), 'Sara')
})

test('owner command «خصوصية» toggles TV privacy', () => {
  assert.deepEqual(parseAssistantOwnerCommand('خصوصية'), { action: 'privacy' })
  assert.deepEqual(parseAssistantOwnerCommand('خُصُوصِيَّة'), { action: 'privacy' })
  assert.deepEqual(parseAssistantOwnerCommand('privacy'), { action: 'privacy' })
  assert.equal(parseAssistantOwnerCommand('الخصوصية مهمة'), null)
})

test('reason labels', () => {
  assert.deepEqual(reasonLabels(['repeated:5', 'brain']), ['5 رَسَائِلَ فِي دَقَائِقَ', 'تَقْدِيرُ المُسَاعِدِ'])
})

test('page: RTL, ES5 polling, and stranger text only ever goes in as textContent', () => {
  const html = tvPage()
  assert.match(html, /<html lang="ar" dir="rtl">/)
  assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/.test(html), 'no HTML sinks')
  const script = html.slice(html.indexOf('<script>'), html.indexOf('</script>'))
  assert.ok(!/=>|\blet\b|\bconst\b|`|fetch\(/.test(script), 'ES5 only for old TV browsers')
  assert.ok(script.includes('XMLHttpRequest'))
  assert.ok(!/method\s*[:=]\s*['"]POST|open\('POST/.test(script), 'the page never writes')
  assert.match(tvPage({ big: true }), /#dtext\{font-size:48px/)
})

test('token check', () => {
  const t = newTvToken()
  assert.ok(t.length >= 20)
  assert.ok(tokenOk(t, t))
  assert.ok(!tokenOk(t.slice(1), t))
  assert.ok(!tokenOk('', t))
  assert.ok(!tokenOk(null, t))
})

test('server: key required, GET only, read-only', async () => {
  const token = newTvToken()
  const f = new TvFeed()
  f.inbound({ chatId: 'a', name: 'A', text: 'مرحبا', level: 1 })
  const server = http.createServer(tvHandler({ token, snapshot: () => f.snapshot() }))
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const port = (server.address() as any).port
  const get = (p: string, method = 'GET', cookie?: string) => new Promise<{ status: number; body: string; headers: http.IncomingHttpHeaders }>((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: p, method, headers: cookie ? { cookie } : {} }, (res) => {
      let body = ''
      res.on('data', (d) => (body += d))
      res.on('end', () => resolve({ status: res.statusCode!, body, headers: res.headers }))
    })
    req.on('error', reject)
    req.end()
  })
  try {
    assert.equal((await get('/tv/')).status, 403)
    assert.equal((await get(`/tv/state?k=${token}`)).status, 403, 'security fix: the key is never accepted in a sub-resource URL')
    assert.equal((await get('/tv/?k=wrong')).status, 403)
    assert.equal((await get(`/tv/state`, 'POST')).status, 405)
    assert.equal((await get(`/tv/state`, 'DELETE')).status, 405)
    // the QR link is exchanged for an HttpOnly cookie, and the key leaves the address bar
    const swap = await get(`/tv?k=${token}&big=1`)
    assert.equal(swap.status, 302)
    assert.equal(swap.headers.location, '/tv/?big=1')
    assert.ok(!String(swap.headers.location).includes(token))
    const setc = String(swap.headers['set-cookie'])
    assert.match(setc, /HttpOnly/); assert.match(setc, /SameSite=Strict/); assert.ok(!/Secure/.test(setc), 'plain http on the LAN')
    const cookie = setc.split(';')[0]
    const page = await get('/tv/', 'GET', cookie)
    assert.equal(page.status, 200)
    assert.match(String(page.headers['content-security-policy']), /default-src 'none'/)
    assert.equal(page.headers['cache-control'], 'no-store')
    assert.ok(!/k=' \+ encodeURIComponent\(key\)|\?k=/.test(page.body), 'the page never puts the key in a URL')
    const state = await get('/tv/state', 'GET', cookie)
    assert.equal(state.status, 200)
    assert.equal(JSON.parse(state.body).inbox[0].text, 'مرحبا')
    assert.equal((await get('/other', 'GET', cookie)).status, 404)
  } finally {
    server.close()
  }
})

test('short address: PIN once, then a cookie; wrong PINs lock out', async () => {
  const token = newTvToken()
  const pin = '042917'
  const f = new TvFeed()
  f.inbound({ chatId: 'a', name: 'A', text: 'مرحبا', level: 1 })
  const server = http.createServer(tvHandler({ token, pin, snapshot: () => f.snapshot() }))
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const port = (server.address() as any).port
  const get = (p: string, cookie?: string, pinH?: string) => new Promise<{ status: number; body: string; headers: http.IncomingHttpHeaders }>((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: p, headers: { ...(cookie ? { cookie } : {}), ...(pinH ? { 'x-salma-pin': pinH } : {}) } }, (res) => {
      let body = ''
      res.on('data', (d) => (body += d))
      res.on('end', () => resolve({ status: res.statusCode!, body, headers: res.headers }))
    })
    req.on('error', reject)
    req.end()
  })
  try {
    const home = await get('/')
    assert.equal(home.status, 200)
    assert.match(home.body, /data-k="0"/)
    assert.ok(!home.body.includes(pin) && !home.body.includes(token), 'the PIN page reveals nothing')
    assert.equal((await get('/tv/state')).status, 403)
    assert.equal((await get(`/pin?p=${pin}`)).status, 401, 'security fix: a PIN in the URL is ignored')
    const bad = await get('/pin', undefined, '000000')
    assert.equal(bad.status, 401)
    assert.equal(bad.headers['set-cookie'], undefined)
    const ok = await get('/pin', undefined, pin)
    assert.equal(ok.status, 204, 'the PIN page then goes to /tv/ itself')
    const cookie = String(ok.headers['set-cookie']).split(';')[0]
    assert.match(String(ok.headers['set-cookie']), /HttpOnly/)
    assert.equal(cookieToken(cookie), token)
    assert.equal((await get('/tv/', cookie)).status, 200)
    assert.equal(JSON.parse((await get('/tv/state?t=1', cookie)).body).inbox[0].text, 'مرحبا')
    assert.equal((await get('/', cookie)).headers.location, '/tv/')
    // the right PIN cleared the count; 5 wrong PINs lock the short address, even for the right PIN
    for (let i = 0; i < 5; i++) await get('/pin', undefined, '111111')
    assert.match((await get('/')).body, /مُحَاوَلَاتٌ كَثِيرَةٌ/)
    assert.equal((await get('/pin', undefined, pin)).status, 429)
    // the cookie and the full link still work while locked
    assert.equal((await get('/tv/', cookie)).status, 200)
    assert.equal((await get(`/tv/?k=${token}`)).status, 302, 'the full link still links a screen while locked')
  } finally {
    server.close()
  }
})

test('short address is off without a valid PIN', async () => {
  const server = http.createServer(tvHandler({ token: newTvToken(), pin: '12', snapshot: () => new TvFeed().snapshot() }))
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const port = (server.address() as any).port
  const status = (p: string) => new Promise<number>((r) => http.get({ host: '127.0.0.1', port, path: p }, (res) => { res.resume(); r(res.statusCode!) }))
  try {
    assert.equal(await status('/'), 403)
    assert.equal(await status('/pin?p=12'), 403)
    assert.equal(await status('/pin'), 403)
  } finally { server.close() }
})

test('PIN helpers', () => {
  for (let i = 0; i < 50; i++) assert.match(newTvPin(), /^\d{6}$/)
  assert.equal(cookieToken('a=1; tvk=abc%2D1; b=2'), 'abc-1')
  assert.equal(cookieToken('xtvk=1'), null)
  assert.equal(cookieToken(undefined), null)
  assert.match(pinPage({ bad: true }), /غَيْرُ صَحِيحٍ/)
  assert.ok(!/=>|\blet\b|\bconst\b|`/.test(pinPage().split('<script>')[1]), 'ES5 only for old TV browsers')
})

test('speech: what Salma says', () => {
  assert.equal(speechScript({ name: 'أحمد', text: 'متى الاجتماع؟', level: 1, privacy: false }), 'رِسَالَةٌ جَدِيدَةٌ مِنْ أحمد. متى الاجتماع؟')
  assert.equal(speechScript({ name: 'أحمد', text: 'سر', level: 3, privacy: true }), 'رِسَالَةٌ عَاجِلَةٌ مِنْ أحمد.', 'privacy: name only')
  assert.match(speechScript({ name: '+20 100 123 4567', text: 'x', level: 1, privacy: false }), /رَقْمٍ غَيْرِ مَحْفُوظٍ/)
  assert.equal(speechScript({ name: 'منى', text: '🎤 أنا في الطريق', level: 1, privacy: false, voice: true }), 'رِسَالَةٌ صَوْتِيَّةٌ مِنْ منى. أنا في الطريق')
  assert.equal(speechScript({ name: 'A', text: 'see https://x.io/a?b=1 now', level: 1, privacy: false }), 'رِسَالَةٌ جَدِيدَةٌ مِنْ A. see رَابِطٌ now')
  assert.equal(speechScript({ name: 'A', text: '[image]', level: 1, privacy: false }), 'رِسَالَةٌ جَدِيدَةٌ مِنْ A.')
  assert.ok(speechScript({ name: 'A', text: 'كلمة '.repeat(200), level: 1, privacy: false }).length < 360)
})

test('speech: clips expire and are served only with the key', async () => {
  let t = 0
  const sp = new TvSpeech({ now: () => t })
  const id = sp.put(Buffer.from('ID3'))
  assert.match(id, /^[a-f0-9]{12}$/)
  assert.deepEqual(sp.ids(), [id])
  for (let i = 0; i < 12; i++) sp.put(Buffer.from([i]))
  assert.equal(sp.ids().length, 10)
  assert.equal(sp.get(id), null, 'oldest dropped')
  const last = sp.ids()[9]
  t = 11 * 60_000
  assert.equal(sp.get(last), null, 'expired after 10 minutes')

  const token = newTvToken()
  const f = new TvFeed()
  f.speakOn = true
  const clip = f.speech.put(Buffer.from('MP3DATA'))
  assert.deepEqual(f.snapshot().say, [clip])
  assert.equal(f.snapshot().speak, true)
  const server = http.createServer(tvHandler({ token, snapshot: () => f.snapshot(), audio: (i) => f.speech.get(i) }))
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const port = (server.address() as any).port
  const C = { cookie: `tvk=${token}` }
  const get = (p: string, h: Record<string, string> = {}) => new Promise<{ status: number; body: string; type: string }>((r) => http.get({ host: '127.0.0.1', port, path: p, headers: h }, (res) => { let b = ''; res.on('data', (d) => (b += d)); res.on('end', () => r({ status: res.statusCode!, body: b, type: String(res.headers['content-type']) })) }))
  try {
    assert.equal((await get(`/tv/say/${clip}.mp3`)).status, 403)
    assert.equal((await get(`/tv/say/${clip}.mp3?k=${token}`)).status, 403, 'not with the key in the URL')
    const ok = await get(`/tv/say/${clip}.mp3`, C)
    assert.equal(ok.status, 200)
    assert.equal(ok.type, 'audio/mpeg')
    assert.equal(ok.body, 'MP3DATA')
    assert.equal((await get('/tv/say/aaaaaaaaaaaa.mp3', C)).status, 404)
    assert.equal((await get('/tv/say/../../x.mp3', C)).status, 404)
    f.speakOn = false
    assert.deepEqual(f.snapshot().say, [])
    assert.equal((await get('/tv/keepawake.mp4')).status, 403)
    const v = await get('/tv/keepawake.mp4', C)
    assert.equal(v.status, 200)
    assert.equal(v.type, 'video/mp4')
  } finally { server.close() }
})

test('tripwire: tv.ts cannot reach WhatsApp', () => {
  const src = fs.readFileSync(new URL('../tv.ts', import.meta.url), 'utf8')
  for (const w of ['sendMessage', 'updateBlockStatus', 'sendPermits', 'proposeDraft', 'decide(', 'baileys']) assert.ok(!src.includes(w), `tv.ts must not mention ${w}`)
})

test('home network only: public addresses are refused', async () => {
  const { isHomeAddress } = await import('../tv.ts')
  for (const a of ['127.0.0.1', '::1', '10.0.0.5', '172.16.0.1', '172.31.255.255', '192.168.1.20', '169.254.3.4', '::ffff:192.168.1.9', 'fd12:3456::1', 'fe80::1'])
    assert.equal(isHomeAddress(a), true, a)
  for (const a of ['8.8.8.8', '172.32.0.1', '100.64.0.1', '41.33.1.2', '::ffff:41.33.1.2', '2001:4860::8888', '', undefined])
    assert.equal(isHomeAddress(a as any), false, String(a))
  const server = http.createServer(tvHandler({ token: newTvToken(), pin: '123456', snapshot: () => new TvFeed().snapshot(), allowAddress: () => false }))
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const port = (server.address() as any).port
  const status = (p: string) => new Promise<number>((r) => http.get({ host: '127.0.0.1', port, path: p }, (res) => { res.resume(); r(res.statusCode!) }))
  try {
    assert.equal(await status('/'), 403, 'not even the PIN page')
  } finally { server.close() }
})

test('feed: groups and status posts have their own lists, are never urgent and never count as messages', () => {
  const c = clock()
  const f = new TvFeed({ tz: 'UTC', now: c.now })
  f.group({ id: 'g1@g.us', name: 'Family', who: 'Sara', text: 'سر المجموعة' })
  f.group({ id: 'g1@g.us', name: 'Family', who: 'Ali', text: 'ضروري' })
  for (let i = 0; i < 5; i++) f.status({ id: 's@lid', name: 'Mona', text: 'سر الحالة' })
  let s = f.snapshot()
  assert.equal(s.inbox.length, 0)
  assert.equal(s.urgent, null)
  assert.deepEqual(s.stats, { urgent: 0, drafts: 0, answered: 0, today: 0 })
  assert.deepEqual(s.groups.map((g) => g.who), ['Ali', 'Sara'], 'newest first')
  assert.equal(s.statuses.length, 5)
  assert.deepEqual(s.map.groups, [{ name: 'Family', count: 2, level: 1 }])
  assert.deepEqual(s.map.statuses, [{ name: 'Mona', count: 5, level: 1 }])
  f.setPrivacy(true)
  assert.ok(!JSON.stringify(f.snapshot()).includes('سر'), 'privacy mode hides group and status text too')
  c.advance(24 * 3600_000)
  s = f.snapshot()
  assert.deepEqual(s.map, { people: [], groups: [], statuses: [] }, 'the map starts again each day')
})

test('feed: the whole inbox is sent so the page can scroll, up to 100', () => {
  const f = new TvFeed()
  for (let i = 0; i < 130; i++) f.inbound({ chatId: `c${i}`, name: `N${i}`, text: 't', level: i === 0 ? 3 : 1 })
  const s = f.snapshot()
  assert.equal(s.inbox.length, 100)
  assert.equal(s.map.people.length, 6)
  assert.equal(s.map.people[0].level, 3, 'urgent people come first on the map')
})

test('passive messages: status posts always, unconfigured groups only in assistant mode', () => {
  const on = { assistantMode: true, groupConfigured: false }
  assert.equal(passiveKind('status@broadcast', on), 'status')
  assert.equal(passiveKind('status@broadcast', { assistantMode: false, groupConfigured: false }), 'status')
  assert.equal(passiveKind('1@g.us', on), 'group')
  assert.equal(passiveKind('1@g.us', { ...on, groupConfigured: true }), null, 'a configured group keeps its own rules')
  assert.equal(passiveKind('1@g.us', { ...on, assistantMode: false }), null, 'other modes still drop unknown groups')
  assert.equal(passiveKind('1@s.whatsapp.net', on), null)
})

test('phone layout: no fixed stage, readable sizes, and the PIN pad fits a narrow screen', () => {
  const html = tvPage()
  assert.match(html, /\.phone #stage\{position:static;width:auto;height:auto/)
  assert.match(html, /Math\.min\(w, h\) < 600/, 'a phone lying down still gets the phone layout')
  assert.match(html, /\.land main\{flex-direction:row/, 'two columns in landscape')
  assert.match(html, /orientationchange/)
  assert.match(pinPage(), /orientation:portrait/)
})

test('phone controls: a big sound button, a sound switch and a retry button', () => {
  const html = tvPage()
  assert.match(html, /<button id="snd" type="button">🔊 اِضْغَطْ هُنَا لِتَشْغِيلِ الصَّوْتِ<\/button>/)
  assert.match(html, /#snd\{position:fixed;[^}]*min-height:64px/, 'full width, at least 48 px high')
  assert.match(html, /<button id="sw" type="button" aria-pressed="true">/)
  assert.match(html, /الصَّوْتُ: مُطْفَأٌ/)
  assert.match(html, /<button id="retry" type="button">أَعِدِ المُحَاوَلَةَ<\/button>/)
  assert.match(html, /au\.src = 'beep\.wav'/, 'the first tap plays the test tone on the same audio element')
  assert.match(html, /localStorage\.setItem\('salma-muted'/)
})

test('test tone: a short valid WAV, served only with the key', async () => {
  assert.equal(TEST_TONE_WAV.toString('ascii', 0, 4), 'RIFF')
  assert.equal(TEST_TONE_WAV.toString('ascii', 8, 12), 'WAVE')
  assert.equal(TEST_TONE_WAV.readUInt32LE(24), 22050)
  assert.ok(TEST_TONE_WAV.length > 15000 && TEST_TONE_WAV.length < 30000)
  const token = 'b'.repeat(32)
  const h = tvHandler({ token, feed: new TvFeed() } as any)
  const call = (u: string) => new Promise<{ status: number; type: string }>((ok) => {
    const res: any = { writeHead(c: number, hd: any) { this.c = c; this.t = hd['Content-Type'] }, end() { ok({ status: this.c, type: this.t }) } }
    h({ url: u, method: 'GET', headers: u.includes('#c') ? { cookie: `tvk=${token}` } : {}, socket: { remoteAddress: '127.0.0.1' } } as any, res)
  })
  assert.equal((await call('/tv/beep.wav')).status, 403)
  assert.equal((await call(`/tv/beep.wav?k=${token}`)).status, 403, 'not with the key in the URL')
  const r = await call('/tv/beep.wav#c')
  assert.equal(r.status, 200); assert.equal(r.type, 'audio/wav')
})

test('feed: a group name that arrives later fixes the rows already shown (device test item 5)', () => {
  const f = new TvFeed({ tz: 'UTC' })
  f.group({ id: '120363000@g.us', name: '120363000', who: 'Ali', text: 'hi' })
  const v = f.snapshot().version
  f.renameGroup('120363000@g.us', 'العائلة')
  const s = f.snapshot()
  assert.equal(s.groups[0].name, 'العائلة'); assert.ok(s.version > v)
  assert.equal(s.map.groups[0].name, 'العائلة')
  f.renameGroup('other@g.us', 'x'); assert.equal(f.snapshot().groups[0].name, 'العائلة')
})
