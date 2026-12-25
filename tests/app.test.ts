// CR-20: the installable swipe app (app.ts + its routes in tv.ts).
import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import fs from 'node:fs'
import { appPage, appKeyOk, parseAppAction, newAppKey, rewritePrompt, cleanRewrite, APP_MANIFEST, APP_SW } from '../app.ts'
import { tvHandler, TvFeed } from '../tv.ts'

test('app key: random, long, timing-safe; never the TV key path', () => {
  const k = newAppKey()
  assert.match(k, /^[A-Za-z0-9_-]{32}$/)
  assert.notEqual(newAppKey(), k)
  assert.equal(appKeyOk(k, k), true); assert.equal(appKeyOk(k + 'x', k), false); assert.equal(appKeyOk(undefined, k), false)
  assert.equal(appKeyOk('short', 'short'), false, 'a short expected key never matches')
})

test('actions: only the four, a sane code, a small body', () => {
  assert.deepEqual(parseAppAction('{"action":"send","code":"AB12"}'), { action: 'send', code: 'ab12' })
  for (const a of ['refuse', 'shorter', 'clarify']) assert.equal(parseAppAction(JSON.stringify({ action: a, code: 'ab12' }))?.action, a)
  assert.equal(parseAppAction('{"action":"delete","code":"ab12"}'), null)
  assert.equal(parseAppAction('{"action":"send","code":"../x"}'), null)
  assert.equal(parseAppAction('not json'), null)
  assert.equal(parseAppAction(JSON.stringify({ action: 'send', code: 'ab12', pad: 'x'.repeat(3000) })), null)
})

test('rewrite prompts and cleaning', () => {
  assert.match(rewritePrompt('shorter', { incoming: 'a', reply: 'b' }).system, /much shorter/)
  assert.match(rewritePrompt('clarify', { incoming: 'a', reply: 'b' }).system, /ONE short, polite clarifying question/)
  assert.equal(cleanRewrite('الرد: «تمام»'), 'تمام')
  assert.equal(cleanRewrite(''), null); assert.equal(cleanRewrite('x'.repeat(3000)), null)
})

test('page: ES5 for old and low-cost phones, swipes + buttons + keys + voice, theme and read-aloud', () => {
  const html = appPage()
  const js = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'))
  assert.doesNotThrow(() => new Function(js))
  const code = js.replace(/'(?:[^'\\]|\\.)*'/g, "''").replace(/\/(?:[^/\\\n]|\\.)+\/[gimuy]*/g, '//')
  assert.ok(!/=>|`|\blet\s|\bconst\s|\bclass\s|\basync\b|\bawait\b|\.\.\.[a-z]/.test(code), 'ES5 only')
  assert.ok(!/fetch\(/.test(code), 'XHR, not fetch (old Android browsers)')
  for (const w of ['touchstart', 'touchend', 'mousedown', 'onkeydown', "'send'", "'refuse'", "'shorter'", "'clarify'"]) assert.ok(js.includes(w), w)
  assert.match(js, /keyCode/); assert.match(js, /SpeechRecognition/); assert.match(js, /SpeechSynthesisUtterance/)
  assert.match(js, /salma-theme/); assert.match(js, /سَيُرْسَلُ بَعْدَ/, '5-second undo before sending')
  assert.match(js, /\[#&\]a=/, 'the app key is read from the URL fragment'); assert.match(js, /history\.replaceState/, 'and removed from the address bar')
  assert.ok(html.length < 25000, 'light page')
  const m = JSON.parse(APP_MANIFEST); assert.equal(m.display, 'standalone'); assert.equal(m.dir, 'rtl')
  assert.match(APP_SW, /\(feed\|act\)/, 'the worker never caches messages')
})

test('routes: the TV key can show the page but never act; the app key acts; POST only for /act', async () => {
  const token = 'T'.repeat(24), key = newAppKey()
  const calls: string[] = []
  const app = {
    key: () => key,
    feed: () => ({ cards: [{ code: 'ab12', chat: 'x', group: false, from: 'أحمد', incoming: 'هتيجي؟', reply: 'أيوه', task: false }], privacy: false, at: 'x' }),
    act: async (a: string, c: string) => { calls.push(`${a}:${c}`); return { ok: true, message: 'ok' } },
  }
  const server = http.createServer(tvHandler({ token, snapshot: () => new TvFeed().snapshot(), app: app as any }))
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const port = (server.address() as any).port
  const C = { cookie: `tvk=${token}` }
  const req = async (method: string, p: string, h: Record<string, string> = {}, body?: string) => { const r = await fetch(`http://127.0.0.1:${port}${p}`, { method, headers: h, body, redirect: 'manual' }); return { status: r.status, text: await r.text(), loc: r.headers.get('location') } }
  try {
    assert.equal((await req('GET', '/tv/app/')).status, 403, 'nothing without the screen link')
    assert.equal((await req('GET', '/tv/app/manifest.json')).status, 200, 'install files are public (no data)')
    assert.equal((await req('GET', '/tv/app/icon-192.png')).status, 200)
    const swap = await req('GET', `/tv/app/?k=${token}`)
    assert.equal(swap.status, 302); assert.equal(swap.loc, '/tv/app/')
    assert.equal((await req('GET', '/tv/app/', C)).status, 200)
    assert.equal((await req('GET', '/tv/app/feed', C)).status, 401, 'the TV key alone cannot read drafts')
    assert.equal((await req('POST', '/tv/app/act', { ...C, 'content-type': 'application/json' }, '{"action":"send","code":"ab12"}')).status, 401, 'the TV key alone can never act')
    assert.deepEqual(calls, [])
    const { appSign } = await import('../app.ts')
    const signed = async (method: string, p: string, body = '') => { const n = JSON.parse((await req('GET', '/tv/app/challenge', C)).text).n; return { ...C, 'content-type': 'application/json', 'x-salma-app-nonce': n, 'x-salma-app-sig': appSign(key, n, method, p, body) } }
    const feed = await req('GET', '/tv/app/feed', await signed('GET', '/tv/app/feed'))
    assert.equal(feed.status, 200); assert.equal(JSON.parse(feed.text).cards[0].code, 'ab12')
    const b1 = '{"action":"refuse","code":"ab12"}'
    assert.equal((await req('POST', '/tv/app/act', await signed('POST', '/tv/app/act', b1), b1)).status, 200)
    assert.deepEqual(calls, ['refuse:ab12'])
    const b2 = '{"action":"wipe","code":"ab12"}'
    assert.equal((await req('POST', '/tv/app/act', await signed('POST', '/tv/app/act', b2), b2)).status, 400)
    assert.equal((await req('POST', '/tv/state', C)).status, 405, 'POST nowhere else')
    assert.equal((await req('POST', '/tv/app/feed', C)).status, 405)
    assert.equal((await req('GET', '/tv/app/act', C)).status, 405, 'acting needs POST')
  } finally { server.close() }
})

test('Caddy: app key added only on the app feed/act, after the gate; stripped elsewhere', () => {
  const c = fs.readFileSync(new URL('../deploy/vps/Caddyfile', import.meta.url), 'utf8')
  assert.match(c, /@app path \/tv\/app\/feed \/tv\/app\/act/)
  assert.match(c, /handle @app \{\s*forward_auth 127\.0\.0\.1:9080/)
  assert.match(c, /header_up X-Salma-App-Key \{env\.SALMA_APP_KEY\}/)
  assert.match(c, /header_up -X-Salma-App-Key/)
})

test('security: the ES5 HMAC in the page matches Node crypto (incl. Arabic and long keys)', async () => {
  const vm = await import('node:vm')
  const { SHA256_JS, appSign } = await import('../app.ts')
  const box: any = {}; vm.runInNewContext(SHA256_JS + ';this.hmacHex=hmacHex;', box)
  for (const [k, n, meth, p, b] of [['k'.repeat(32), 'a'.repeat(32), 'POST', '/tv/app/act', '{"action":"send","code":"ab12"}'], ['x'.repeat(20), 'b'.repeat(32), 'GET', '/tv/app/feed', ''], ['ك'.repeat(70), 'c'.repeat(32), 'POST', '/tv/app/act', 'سلمى ✓ ' + 'y'.repeat(200)]]) {
    assert.equal(box.hmacHex(k, `${n}.${meth}.${p}.${b}`), appSign(k, n, meth, p, b), `hmac for ${k.slice(0, 3)}`)
  }
})

test('security: app requests need a fresh signed challenge; a captured request cannot be replayed; bare key only from the B5 proxy', async () => {
  const { appSign } = await import('../app.ts')
  const token = 'T'.repeat(24), key = newAppKey(); const calls: string[] = []
  const app = { key: () => key, feed: () => ({ cards: [], privacy: false, at: 'x' }), act: async (a: string, c: string) => { calls.push(a + ':' + c); return { ok: true, message: 'ok' } }, trustedProxy: ['10.66.0.1'] }
  const server = http.createServer(tvHandler({ token, snapshot: () => new TvFeed().snapshot(), app: app as any }))
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const port = (server.address() as any).port
  const C = { cookie: `tvk=${token}` }
  const req = async (method: string, p: string, h: Record<string, string> = {}, body?: string) => { const r = await fetch(`http://127.0.0.1:${port}${p}`, { method, headers: h, body }); return { status: r.status, j: await r.json().catch(() => ({})) } }
  try {
    assert.equal((await req('GET', '/tv/app/feed', { ...C, 'x-salma-app-key': key })).status, 401, 'the bare key from the LAN is refused (sniffable on http)')
    const n1 = (await req('GET', '/tv/app/challenge', C)).j.n
    assert.match(n1, /^[a-f0-9]{32}$/)
    const body = '{"action":"refuse","code":"ab12"}'
    const H = { ...C, 'content-type': 'application/json', 'x-salma-app-nonce': n1, 'x-salma-app-sig': appSign(key, n1, 'POST', '/tv/app/act', body) }
    assert.equal((await req('POST', '/tv/app/act', H, body)).status, 200)
    assert.deepEqual(calls, ['refuse:ab12'])
    assert.equal((await req('POST', '/tv/app/act', H, body)).status, 401, 'replaying the captured request fails: the challenge is used up')
    const n2 = (await req('GET', '/tv/app/challenge', C)).j.n
    const forged = '{"action":"send","code":"ab12"}'
    assert.equal((await req('POST', '/tv/app/act', { ...H, 'x-salma-app-nonce': n2 }, forged)).status, 401, 'an old signature cannot authorize a different action')
    const n3 = (await req('GET', '/tv/app/challenge', C)).j.n
    assert.equal((await req('GET', '/tv/app/feed', { ...C, 'x-salma-app-nonce': n3, 'x-salma-app-sig': appSign(key, n3, 'GET', '/tv/app/feed', '') })).status, 200)
    assert.equal((await req('GET', '/tv/app/challenge')).status, 403, 'no challenge without the screen link')
  } finally { server.close() }
  // the proxy path: same handler, bare key accepted only from 10.66.0.1
  const h2 = tvHandler({ token, snapshot: () => new TvFeed().snapshot(), app: app as any, allowAddress: () => true })
  const call = (addr: string) => new Promise<number>((ok) => {
    const res: any = { writeHead(c: number) { this.c = c }, end() { ok(this.c) } }
    h2({ url: '/tv/app/feed', method: 'GET', headers: { 'x-salma-tv-key': token, 'x-salma-app-key': key }, socket: { remoteAddress: addr } } as any, res)
  })
  assert.equal(await call('10.66.0.1'), 200, 'Caddy through the tunnel')
  assert.equal(await call('::ffff:10.66.0.1'), 200)
  assert.equal(await call('192.168.1.50'), 401, 'any other address needs a signature')
})

test('security: file tools refuse places that hold secrets', async () => {
  const { isSecretPath } = await import('../secret-paths.ts')
  const home = '/home/u'
  for (const p of ['/home/u/.ssh/id_rsa', '/home/u/.aws/credentials', '/home/u/project/.env', '/home/u/project/.env.local', '/srv/x/server.key', '/home/u/.config/google-chrome/Default/Cookies', '/home/u/.claude/settings.json', '/data/tv-token', '/data/app-key', '/x/auth.json'])
    assert.equal(isSecretPath(p, home), true, p)
  assert.equal(isSecretPath('C:\\Users\\u\\AppData\\Local\\Google\\Chrome\\User Data\\Default\\Login Data', 'C:\\Users\\u'), true, 'Windows browser profile')
  for (const p of ['/home/u/Pictures/photo.jpg', '/home/u/Documents/report.pdf', '/home/u/sshot.png', '/home/u/envelope.txt'])
    assert.equal(isSecretPath(p, home), false, p)
  const src = fs.readFileSync(new URL('../server.ts', import.meta.url), 'utf8')
  assert.equal((src.match(/assertSendable\(/g) || []).length, 4, 'reply, profile picture and voice note all check (plus the definition)')
  assert.match(src, /if \(real\.startsWith\(inbox \+ path\.sep\)\) return/, 'received media can still be forwarded')
})
