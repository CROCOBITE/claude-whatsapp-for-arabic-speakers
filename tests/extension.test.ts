// B6: the Chrome extension and its feed on home Salma.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import vm from 'node:vm'
import { tvHandler, TvFeed, type ExtFeed } from '../tv.ts'
import { replyOverlap, OWNER_SENT_MATCH } from '../tasks.ts'

const read = (f: string) => fs.readFileSync(new URL(`../extension/${f}`, import.meta.url), 'utf8')
const box: any = {}; vm.runInNewContext(read('lib.js'), { self: box, URL })
const L = box.SalmaLib
const code = (f: string) => read(f).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')

test('manifest: MV3, the smallest permissions, only our two hosts', () => {
  const m = JSON.parse(read('manifest.json'))
  assert.equal(m.manifest_version, 3)
  assert.deepEqual(m.permissions.sort(), ['sidePanel', 'storage'])
  assert.deepEqual(m.host_permissions.sort(), ['https://web.whatsapp.com/*', 'https://whatsupsalma.crocobite.com/*'])
  assert.deepEqual(m.content_scripts[0].matches, ['https://web.whatsapp.com/*'])
  for (const f of ['background.js', 'content.js', 'lib.js', 'sidepanel.html', 'sidepanel.js', 'sidepanel.css', 'icons/128.png']) assert.ok(fs.existsSync(new URL(`../extension/${f}`, import.meta.url)), f)
})

test('content script never sends: no Enter key, no click, no network', () => {
  const c = code('content.js')
  assert.ok(!/Enter|keydown|KeyboardEvent|\.click\(|fetch\(|XMLHttpRequest|WebSocket/.test(c))
  const p = read('sidepanel.js')
  assert.ok(!/innerHTML/.test(p), 'the panel builds text nodes, never HTML from the feed')
})

test('lib: chat names match across tashkeel and alef forms; servers and keys', () => {
  assert.equal(L.headerMatches('فَرِيقُ المَكْتَبِ', ['فريق المكتب']), true)
  assert.equal(L.headerMatches('أحمد علي', ['احمد علي']), true)
  assert.equal(L.headerMatches('فريق المكتب الجديد', ['فريق المكتب']), true)
  assert.equal(L.headerMatches('شخص آخر', ['فريق المكتب']), false)
  assert.equal(L.headerMatches('', ['x']), false)
  assert.equal(L.serverOrigin('https://whatsupsalma.crocobite.com/x'), 'https://whatsupsalma.crocobite.com')
  assert.equal(L.serverOrigin('http://evil.example'), null, 'plain http only for localhost')
  assert.equal(L.serverOrigin('http://localhost:9080'), 'http://localhost:9080')
  assert.equal(L.validKey('slm_' + 'a'.repeat(43)), true); assert.equal(L.validKey('abc'), false)
})

test('owner sent it himself: overlap finds the draft he edited, ignores other messages', () => {
  const draft = 'صباح الخير يا باشمهندس، علشان أجهزه صح:\n1. لأي شهر؟\n2. Excel ولا عرض؟\n3. آخر ميعاد إمتى؟'
  assert.ok(replyOverlap(draft, draft.replace('صباح الخير', 'صباح النور') + '\nشكرًا') >= OWNER_SENT_MATCH)
  assert.ok(replyOverlap(draft, 'تمام هكلمك بعد الاجتماع') < OWNER_SENT_MATCH)
  assert.equal(replyOverlap('', 'x'), 0)
})

test('screen server: /tv/ext/tasks with the B5 header key; privacy and off', async () => {
  const token = 'T'.repeat(24)
  let feed: ExtFeed | null = { tasks: [], acks: [], privacy: false, at: 'now' }
  const f = new TvFeed()
  const server = http.createServer(tvHandler({ token, snapshot: () => f.snapshot(), extTasks: () => feed }))
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const port = (server.address() as any).port
  const get = async (h: Record<string, string> = {}) => { const r = await fetch(`http://127.0.0.1:${port}/tv/ext/tasks`, { headers: h }); return r.status }
  try {
    assert.equal(await get(), 403, 'no key, nothing')
    assert.equal(await get({ 'X-Salma-Tv-Key': 'wrong' }), 403)
    assert.equal(await get({ 'X-Salma-Tv-Key': token }), 200)
    feed = { ...feed!, privacy: true }; assert.equal(await get({ 'X-Salma-Tv-Key': token }), 403)
    feed = null; assert.equal(await get({ 'X-Salma-Tv-Key': token }), 404)
  } finally { server.close() }
})

test('publishing: the zip leaves out docs and store images; publish needs a matching tag and secrets', () => {
  const zip = fs.readFileSync(new URL('../.github/workflows/extension-zip.yml', import.meta.url), 'utf8')
  const pub = fs.readFileSync(new URL('../.github/workflows/extension-publish.yml', import.meta.url), 'utf8')
  for (const w of [zip, pub]) assert.match(w, /-x 'store\/\*'/)
  assert.match(pub, /tags: \['ext-v\*'\]/)
  assert.match(pub, /does not match manifest version/)
  assert.match(pub, /environment: chrome-web-store/)
  assert.match(pub, /::add-mask::\$TOKEN/)
  assert.match(pub, /BASE="https:\/\/chromewebstore\.googleapis\.com"/); assert.match(pub, /\$BASE\/upload\/v2\/\$ITEM:upload/)
  assert.ok(!/secrets\.[A-Z_]+ *\}\}.*echo/.test(pub), 'secrets are never echoed')
})

test('screen server: the tasks feed works with the screen cookie, never with the key in the URL (security fix)', async () => {
  const token = 'T'.repeat(24)
  const server = http.createServer(tvHandler({ token, snapshot: () => new TvFeed().snapshot(), extTasks: () => ({ tasks: [], acks: [], privacy: false, at: 'x' }) }))
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const port = (server.address() as any).port
  try {
    assert.equal((await fetch(`http://127.0.0.1:${port}/tv/ext/tasks?k=${token}`)).status, 403)
    assert.equal((await fetch(`http://127.0.0.1:${port}/tv/ext/tasks`, { headers: { cookie: `tvk=${token}` } })).status, 200)
  } finally { server.close() }
})
