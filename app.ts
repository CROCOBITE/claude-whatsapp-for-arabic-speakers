/**
 * CR-20: Salma as an installable web app (PWA) for every device — PC,
 * laptop, and any phone, old and low-cost ones included. One reply per
 * card: swipe right to send, left to refuse, up for a shorter version,
 * down to ask the sender a clarifying question first. Buttons, arrow keys
 * and voice do the same. Read-aloud and light/dark mode built in (CR-19).
 *
 * This file only builds the page and checks requests. It never sends
 * anything itself: server.ts does the work through the normal draft
 * approval path, and only with the app key (never the TV key).
 *
 * Old phones: plain ES5, XHR, touch events with a mouse/keyboard fallback,
 * no frameworks, no fonts to download, about 20 KB in total.
 */
import crypto from 'node:crypto'

export type AppAction = 'send' | 'refuse' | 'shorter' | 'clarify'
export const APP_ACTIONS: AppAction[] = ['send', 'refuse', 'shorter', 'clarify']

export interface AppCard {
  code: string
  chat: string
  group: boolean
  from: string
  incoming: string
  reply: string
  task: boolean
}
export interface AppFeed { cards: AppCard[]; privacy: boolean; at: string }

/** A new random app key (separate from the TV key). */
export function newAppKey(): string { return crypto.randomBytes(24).toString('base64url') }

/**
 * Security (review 25 Dec): at home the screen server is plain http, so a
 * key sent in a header could be captured on the Wi-Fi and replayed. The app
 * never sends its key: it asks for a one-time challenge and sends
 * HMAC-SHA256(key, challenge.METHOD.path.body). A captured request cannot be
 * replayed (the challenge is used up) or turned into another action.
 */
export function appSign(key: string, nonce: string, method: string, path: string, body: string): string {
  return crypto.createHmac('sha256', key).update(`${nonce}.${method}.${path}.${body}`).digest('hex')
}
export class AppChallenges {
  private map = new Map<string, number>()
  private ttl: number
  private now: () => number
  constructor(o: { ttlMs?: number; now?: () => number } = {}) { this.ttl = o.ttlMs ?? 60_000; this.now = o.now ?? Date.now }
  issue(): string {
    const t = this.now()
    for (const [k, exp] of this.map) if (exp < t) this.map.delete(k)
    if (this.map.size > 500) this.map.delete(this.map.keys().next().value!)
    const n = crypto.randomBytes(16).toString('hex')
    this.map.set(n, t + this.ttl)
    return n
  }
  /** Uses the challenge up, whatever the result. */
  take(n: string | undefined): boolean {
    if (typeof n !== 'string' || !/^[a-f0-9]{32}$/.test(n)) return false
    const exp = this.map.get(n); this.map.delete(n)
    return exp !== undefined && exp >= this.now()
  }
}
export function appSigOk(o: { key: string; nonce: string; method: string; path: string; body: string; sig: string | string[] | undefined }): boolean {
  if (typeof o.sig !== 'string' || !/^[a-f0-9]{64}$/.test(o.sig) || o.key.length < 20) return false
  const a = Buffer.from(appSign(o.key, o.nonce, o.method, o.path, o.body), 'hex'), b = Buffer.from(o.sig, 'hex')
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

/**
 * Minimal SHA-256 + HMAC in ES5 for the page: old phones on plain http have
 * no WebCrypto (crypto.subtle needs HTTPS). Checked against Node's crypto in
 * tests/app.test.ts.
 */
export const SHA256_JS = `function _u8(s){s=unescape(encodeURIComponent(s));var a=[];for(var i=0;i<s.length;i++)a.push(s.charCodeAt(i));return a;}
function _sha(b){var K=[1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298];
var H=[1779033703,3144134277,1013904242,2773480762,1359893119,2600822924,528734635,1541459225];var l=b.length,m=b.slice();m.push(128);while(m.length%64!==56)m.push(0);var bl=l*8;for(var i=7;i>=0;i--){m.push(i>=4?0:(bl>>>(i*8))&255);}
var W=new Array(64);for(var o=0;o<m.length;o+=64){for(var t=0;t<16;t++)W[t]=(m[o+t*4]<<24)|(m[o+t*4+1]<<16)|(m[o+t*4+2]<<8)|m[o+t*4+3];
for(t=16;t<64;t++){var x=W[t-15],y=W[t-2];var s0=((x>>>7)|(x<<25))^((x>>>18)|(x<<14))^(x>>>3);var s1=((y>>>17)|(y<<15))^((y>>>19)|(y<<13))^(y>>>10);W[t]=(W[t-16]+s0+W[t-7]+s1)|0;}
var a=H[0],c=H[1],d=H[2],e=H[3],f=H[4],g=H[5],h=H[6],k=H[7];for(t=0;t<64;t++){var S1=((f>>>6)|(f<<26))^((f>>>11)|(f<<21))^((f>>>25)|(f<<7));var ch=(f&g)^(~f&h);var t1=(k+S1+ch+K[t]+W[t])|0;var S0=((a>>>2)|(a<<30))^((a>>>13)|(a<<19))^((a>>>22)|(a<<10));var mj=(a&c)^(a&d)^(c&d);var t2=(S0+mj)|0;k=h;h=g;g=f;f=(e+t1)|0;e=d;d=c;c=a;a=(t1+t2)|0;}
H[0]=(H[0]+a)|0;H[1]=(H[1]+c)|0;H[2]=(H[2]+d)|0;H[3]=(H[3]+e)|0;H[4]=(H[4]+f)|0;H[5]=(H[5]+g)|0;H[6]=(H[6]+h)|0;H[7]=(H[7]+k)|0;}
var out=[];for(i=0;i<8;i++)for(var j=3;j>=0;j--)out.push((H[i]>>>(j*8))&255);return out;}
function hmacHex(key,msg){var k=_u8(key);if(k.length>64)k=_sha(k);while(k.length<64)k.push(0);var ip=[],op=[];for(var i=0;i<64;i++){ip.push(k[i]^54);op.push(k[i]^92);}
var r=_sha(op.concat(_sha(ip.concat(_u8(msg)))));var h='';for(i=0;i<r.length;i++)h+=(r[i]<16?'0':'')+r[i].toString(16);return h;}`

/** Timing-safe comparison of the app key from a header (only from the B5 proxy). */
export function appKeyOk(given: string | string[] | undefined, expected: string): boolean {
  if (typeof given !== 'string' || !expected || expected.length < 20) return false
  const a = Buffer.from(given), b = Buffer.from(expected)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

/** Validates the JSON body of POST /tv/app/act. */
export function parseAppAction(body: string): { action: AppAction; code: string } | null {
  if (body.length > 2048) return null
  let j: any
  try { j = JSON.parse(body) } catch { return null }
  if (!j || typeof j !== 'object') return null
  const action = j.action
  const code = typeof j.code === 'string' ? j.code.trim().toLowerCase() : ''
  if (!APP_ACTIONS.includes(action) || !/^[a-z0-9]{4,8}$/.test(code)) return null
  return { action, code }
}

/** Prompts for "shorter" and "clarify": the model writes text only, never sends. */
export function rewritePrompt(kind: 'shorter' | 'clarify', o: { incoming: string; reply: string }): { system: string; user: string } {
  const system = kind === 'shorter'
    ? 'You rewrite a WhatsApp reply to be much shorter (about half or less), same language, dialect, tone and meaning. Keep any question the reply asks. Output ONLY the new reply text, nothing else.'
    : 'Before doing a task, the owner wants to ask the sender ONE short, polite clarifying question about what is unclear (deadline, format, scope, which item). Same language and dialect as the sender. Output ONLY the question text, nothing else.'
  const user = `MESSAGE FROM THE SENDER:\n${o.incoming.slice(0, 2000)}\n\nCURRENT DRAFT REPLY:\n${o.reply.slice(0, 2000)}`
  return { system, user }
}

/** Cleans the model's text: one reply, no quotes or labels, a sane length. */
export function cleanRewrite(raw: string): string | null {
  let t = String(raw ?? '').trim().replace(/^```[\s\S]*?\n|```$/g, '').trim()
  t = t.replace(/^(reply|answer|question|الرد|السؤال)\s*[:：]\s*/i, '').replace(/^["«“']|["»”']$/g, '').trim()
  if (!t || t.length > 2000) return null
  return t
}

export const APP_MANIFEST = JSON.stringify({
  name: 'سلمى · Salma',
  short_name: 'سلمى',
  lang: 'ar',
  dir: 'rtl',
  start_url: './',
  scope: './',
  display: 'standalone',
  orientation: 'any',
  background_color: '#06080c',
  theme_color: '#06080c',
  icons: [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
  ],
})

/** Caches the app shell only (never messages), so the app opens offline and says so. */
export const APP_SW = `var C='salma-app-v1';
self.addEventListener('install',function(e){e.waitUntil(caches.open(C).then(function(c){return c.addAll(['./','manifest.json','icon-192.png']);}));self.skipWaiting();});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(x){return x!==C;}).map(function(x){return caches.delete(x);}));}));});
self.addEventListener('fetch',function(e){var u=new URL(e.request.url);if(e.request.method!=='GET'||/\\/(feed|act)$/.test(u.pathname))return;e.respondWith(fetch(e.request).catch(function(){return caches.match(e.request);}));});`

export function appPage(): string {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#06080c">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<link rel="manifest" href="manifest.json">
<link rel="icon" href="icon-192.png">
<link rel="apple-touch-icon" href="icon-192.png">
<title>سلمى</title>
<style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;height:100%}
body{background:#06080c;color:#f1f5f9;font:18px/1.7 Tahoma,"Segoe UI",Arial,sans-serif;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-flex-direction:column;flex-direction:column;-webkit-user-select:none;user-select:none}
.light body,body.light{background:#fcfcfd;color:#0f172a}
#top{display:-webkit-flex;display:flex;-webkit-align-items:center;align-items:center;padding:12px 14px 4px}
#top h1{-webkit-flex:1;flex:1;margin:0;font:700 28px "Traditional Arabic",Amiri,serif;color:#d4af37}
body.light #top h1{color:#b8860b}
.ic{width:46px;height:46px;margin-right:8px;border-radius:50%;border:2px solid rgba(212,175,55,.5);background:transparent;color:inherit;font-size:20px;cursor:pointer}
#st{margin:6px 14px;padding:8px 14px;border-radius:14px;font-size:15px;background:rgba(94,234,212,.12);color:#5eead4}
body.light #st{background:#e6f6f3;color:#0f766e}
#st.bad{background:rgba(244,63,94,.14);color:#fb7185}body.light #st.bad{background:#fdecec;color:#b91c1c}
#count{padding:0 16px;font-size:15px;opacity:.8}
#wrap{-webkit-flex:1;flex:1;position:relative;margin:10px 14px;min-height:300px}
#card{position:absolute;top:0;left:0;right:0;bottom:0;border-radius:24px;padding:18px;overflow:auto;background:rgba(255,255,255,.05);border:2px solid rgba(212,175,55,.4);-webkit-transition:-webkit-transform .2s,opacity .2s;transition:transform .2s,opacity .2s;touch-action:none}
body.light #card{background:#fff;border-color:rgba(184,134,11,.35);box-shadow:0 8px 22px rgba(15,23,42,.08)}
.from{font-weight:700;font-size:20px}.msg{font-size:16px;opacity:.85;margin:4px 0 10px;white-space:pre-wrap;word-wrap:break-word}
.lab{font-size:13px;font-weight:700;color:#d4af37}body.light .lab{color:#92400e}
.rep{margin-top:6px;border-radius:16px;padding:12px;font-size:19px;line-height:1.8;background:rgba(212,175,55,.12);white-space:pre-wrap;word-wrap:break-word}
body.light .rep{background:#fff8e6}
#hint{position:absolute;top:50%;left:0;right:0;text-align:center;font:700 26px Tahoma,sans-serif;opacity:0;pointer-events:none}
.empty{text-align:center;padding:40px 10px;font-size:20px;opacity:.8}
#btns{display:-webkit-flex;display:flex;-webkit-flex-wrap:wrap;flex-wrap:wrap;padding:4px 10px 10px}
#btns button{-webkit-flex:1 1 45%;flex:1 1 45%;margin:4px;min-height:56px;border:0;border-radius:16px;font:700 17px Tahoma,sans-serif;color:#fff;cursor:pointer}
.b-send{background:#0f766e}.b-refuse{background:#b91c1c}.b-shorter{background:#92400e}.b-clarify{background:#334155}
#undo{display:none;margin:0 14px 10px;padding:14px;border-radius:16px;background:#fbbf24;color:#06080c;font:700 18px Tahoma,sans-serif;text-align:center;cursor:pointer}
#pair{display:none;padding:20px;font-size:17px}
#pair b{color:#d4af37}
button:focus{outline:3px solid #5eead4;outline-offset:2px}
@media (min-width:900px){#wrap{max-width:760px;margin:10px auto;width:100%}#btns,#undo{max-width:760px;margin-left:auto;margin-right:auto;width:100%}}
@media (prefers-reduced-motion:reduce){#card{transition:none}}
@media (max-height:620px){#wrap{min-height:200px;margin:6px 10px}#top{padding:8px 10px 2px}#top h1{font-size:22px}.ic{width:40px;height:40px}#btns button{min-height:48px;font-size:15px}.rep{font-size:17px}}
</style>
</head>
<body>
<div id="top"><h1>سَلْمَى</h1>
 <button class="ic" id="mic" type="button" aria-label="أوامر بالصوت" hidden>🎤</button>
 <button class="ic" id="say" type="button" aria-label="اقرئي البطاقة">🔊</button>
 <button class="ic" id="theme" type="button" aria-label="الوضع الفاتح أو الداكن">☀️</button>
</div>
<div id="st" role="status">…</div>
<div id="count"></div>
<div id="pair"><p>لِرَبْطِ هَذَا الجِهَازِ بِسَلْمَى: افْتَحْ لَوْحَةَ سَلْمَى عَلَى الحَاسُوبِ ← <b>📱 افْتَحْ عَلَى الهَاتِفِ</b> ← <b>تَطْبِيقُ السَّحْبِ</b>، وَامْسَحِ الرَّمْزَ بِكَامِيرَا هَذَا الهَاتِفِ.</p><p>أَوِ ادْخُلْ مِنْ <b>whatsupsalma.crocobite.com</b> بِبَصْمَةِ الوَجْهِ.</p></div>
<div id="wrap"><div id="card" tabindex="0" aria-live="polite"></div><div id="hint"></div></div>
<div id="undo" role="button" tabindex="0"></div>
<div id="btns">
 <button type="button" class="b-send" data-a="send">→ أَرْسِلْ</button>
 <button type="button" class="b-refuse" data-a="refuse">ارْفُضْ ←</button>
 <button type="button" class="b-shorter" data-a="shorter">↑ أَقْصَرُ</button>
 <button type="button" class="b-clarify" data-a="clarify">↓ اسْتَوْضِحْ أَوَّلًا</button>
</div>
<script>
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var cards = [], idx = 0, busy = false, pending = null, timer = null, key = '';
  // The app key arrives once in the link after "#" (never sent to the server) and stays on this device.
  try {
    var m = /[#&]a=([A-Za-z0-9_-]{20,})/.exec(location.hash);
    if (m) { localStorage.setItem('salma-app-key', m[1]); history.replaceState(null, '', location.pathname); }
    key = localStorage.getItem('salma-app-key') || '';
  } catch (e) {}
  var LABEL = { send: 'أُرْسِلَ ✓', refuse: 'رُفِضَ — لَمْ يُرْسَلْ شَيْءٌ', shorter: 'يَكْتُبُ رَدًّا أَقْصَرَ…', clarify: 'يَكْتُبُ سُؤَالًا لِلِاسْتِيضَاحِ…' };
  function el(t, c, s) { var e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; }
  function status(t, bad) { $('st').textContent = t; $('st').className = bad ? 'bad' : ''; }
  ${SHA256_JS}
  // Never sends the key: a one-time challenge, signed. Through B5 (no key on
  // this device) Caddy adds the key after Face ID instead.
  function raw(method, url, body, headers, done) {
    var x = new XMLHttpRequest();
    x.open(method, url, true);
    for (var h in headers) if (headers.hasOwnProperty(h)) x.setRequestHeader(h, headers[h]);
    if (body) x.setRequestHeader('Content-Type', 'application/json');
    x.onreadystatechange = function () { if (x.readyState !== 4) return; var j = {}; try { j = JSON.parse(x.responseText || '{}'); } catch (e) {} done(x.status, j); };
    x.send(body || null);
  }
  function xhr(method, url, body, done) {
    var b = body ? JSON.stringify(body) : '';
    if (!key) { raw(method, url, b, {}, done); return; }
    raw('GET', 'challenge?_=' + Date.now(), '', {}, function (st, j) {
      if (st !== 200 || !j.n) { done(st || 0, j); return; }
      var path = location.pathname.replace(/[^/]*$/, '') + url.split('?')[0];
      raw(method, url, b, { 'X-Salma-App-Nonce': j.n, 'X-Salma-App-Sig': hmacHex(key, j.n + '.' + method + '.' + path + '.' + b) }, done);
    });
  }
  // CR-19: light/dark, remembered; follows the device the first time.
  var light = false;
  try { var t0 = localStorage.getItem('salma-theme'); light = t0 ? t0 === 'light' : !!(window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches); } catch (e) {}
  function theme() { document.body.className = light ? 'light' : ''; $('theme').textContent = light ? '🌙' : '☀️'; }
  $('theme').onclick = function () { light = !light; try { localStorage.setItem('salma-theme', light ? 'light' : 'dark'); } catch (e) {} theme(); };
  theme();
  // Read aloud: Salma's voice if the device has it, else any Arabic voice.
  if (window.speechSynthesis) { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = function () { speechSynthesis.getVoices(); }; }
  function voice() { var vs = window.speechSynthesis ? speechSynthesis.getVoices() : [], i; for (i = 0; i < vs.length; i++) if (/salma/i.test(vs[i].name)) return vs[i]; for (i = 0; i < vs.length; i++) if (/^ar/i.test(vs[i].lang)) return vs[i]; return null; }
  function speak(t) {
    if (!window.speechSynthesis || !voice()) return false; // no Arabic voice: say so instead of silence
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(t); u.lang = 'ar-EG'; var v = voice(); if (v) u.voice = v; u.rate = 0.9; speechSynthesis.speak(u); return true;
  }
  $('say').onclick = function () {
    if (window.speechSynthesis && speechSynthesis.speaking) { speechSynthesis.cancel(); return; }
    var c = cards[idx];
    var t = c ? ('رِسَالَةٌ مِنْ ' + c.from + '. ' + c.incoming + '. الرَّدُّ المُقْتَرَحُ: ' + c.reply + '. اسْحَبْ يَمِينًا لِلْإِرْسَالِ، أَوْ يَسَارًا لِلرَّفْضِ.') : $('card').textContent;
    if (!speak(t)) status('🔇 لَا يُوجَدُ صَوْتٌ عَرَبِيٌّ عَلَى هَذَا الجِهَازِ', true);
  };
  function render() {
    var box = $('card'); while (box.firstChild) box.removeChild(box.firstChild);
    box.style.transform = box.style.webkitTransform = ''; box.style.opacity = 1;
    var c = cards[idx];
    $('count').textContent = cards.length ? (idx + 1) + ' مِنْ ' + cards.length : '';
    $('btns').style.display = c ? '' : 'none';
    if (!c) { box.appendChild(el('div', 'empty', 'لَا رُدُودَ تَنْتَظِرُكَ الآنَ ✨')); return; }
    box.appendChild(el('div', 'from', c.from + (c.group ? ' · 👥' : '') + (c.task ? ' · 📋' : '')));
    if (c.incoming) box.appendChild(el('div', 'msg', '«' + c.incoming + '»'));
    box.appendChild(el('div', 'lab', 'الرَّدُّ المُقْتَرَحُ'));
    box.appendChild(el('div', 'rep', c.reply));
  }
  function load() {
    xhr('GET', 'feed?_=' + Date.now(), null, function (st, j) {
      if (st === 401) { $('pair').style.display = 'block'; status('هَذَا الجِهَازُ غَيْرُ مَرْبُوطٍ بَعْدُ', true); $('wrap').style.display = 'none'; $('btns').style.display = 'none'; return; }
      if (st === 403) { status('وَضْعُ الخُصُوصِيَّةِ مُشْتَغِلٌ', true); cards = []; render(); return; }
      if (st !== 200) { status('سَلْمَى فِي البَيْتِ لَا تُجِيبُ', true); return; }
      var old = cards[idx] && cards[idx].code;
      cards = j.cards || []; idx = 0;
      for (var i = 0; i < cards.length; i++) if (cards[i].code === old) idx = i;
      status('● مُتَّصِلَةٌ · ' + cards.length + ' رُدُودٍ تَنْتَظِرُكَ');
      if (!pending) render();
    });
  }
  function act(a) {
    var c = cards[idx]; if (!c || busy) return;
    if (a === 'send') {
      // 5 seconds to change your mind before anything is sent.
      pending = c; var left = 5;
      fly(1);
      var u = $('undo'); u.style.display = 'block';
      var tick = function () { u.textContent = 'سَيُرْسَلُ بَعْدَ ' + left + ' ثَوَانٍ — اضْغَطْ لِلتَّرَاجُعِ'; };
      tick();
      timer = setInterval(function () { left--; if (left > 0) { tick(); return; } clearInterval(timer); u.style.display = 'none'; post('send', pending); pending = null; }, 1000);
      return;
    }
    if (a === 'refuse') fly(-1);
    post(a, c);
  }
  function post(a, c) {
    busy = true; status(LABEL[a]);
    xhr('POST', 'act', { action: a, code: c.code }, function (st, j) {
      busy = false;
      if (st === 200) { status(j.message || LABEL[a]); speak(j.message || LABEL[a]); }
      else status(j.message || 'تَعَذَّرَ التَّنْفِيذُ، لَمْ يُرْسَلْ شَيْءٌ', true);
      load();
    });
  }
  $('undo').onclick = function () { if (!pending) return; clearInterval(timer); pending = null; this.style.display = 'none'; status('تَرَاجَعْتَ؛ لَمْ يُرْسَلْ شَيْءٌ'); render(); };
  function fly(dir) { var box = $('card'); var t = 'translateX(' + (dir * 120) + '%)'; box.style.transform = box.style.webkitTransform = t; box.style.opacity = 0; }
  // Buttons, keyboard (PC/laptop), and swipes (touch).
  var bs = $('btns').getElementsByTagName('button');
  for (var i = 0; i < bs.length; i++) bs[i].onclick = function () { act(this.getAttribute('data-a')); };
  document.onkeydown = function (e) {
    var k = e.keyCode;
    if (k === 39) act('send'); else if (k === 37) act('refuse'); else if (k === 38) { e.preventDefault(); act('shorter'); } else if (k === 40) { e.preventDefault(); act('clarify'); }
  };
  var sx = 0, sy = 0, on = false;
  var card = $('card');
  function start(x, y) { sx = x; sy = y; on = true; }
  function move(x, y) {
    if (!on) return; var dx = x - sx, dy = y - sy;
    card.style.transform = card.style.webkitTransform = 'translate(' + dx + 'px,' + dy + 'px) rotate(' + (dx / 25) + 'deg)';
    var h = $('hint'); h.style.opacity = Math.min(1, (Math.abs(dx) + Math.abs(dy)) / 120);
    h.textContent = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '→ أَرْسِلْ' : 'ارْفُضْ ←') : (dy < 0 ? '↑ أَقْصَرُ' : '↓ اسْتَوْضِحْ');
  }
  function end(x, y) {
    if (!on) return; on = false; $('hint').style.opacity = 0;
    var dx = x - sx, dy = y - sy, min = Math.min(90, window.innerWidth / 4);
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > min) act(dx > 0 ? 'send' : 'refuse');
    else if (Math.abs(dy) > min) act(dy < 0 ? 'shorter' : 'clarify');
    else render();
  }
  card.addEventListener('touchstart', function (e) { var t = e.touches[0]; start(t.clientX, t.clientY); }, false);
  card.addEventListener('touchmove', function (e) { var t = e.touches[0]; move(t.clientX, t.clientY); e.preventDefault(); }, false);
  card.addEventListener('touchend', function (e) { var t = e.changedTouches[0]; end(t.clientX, t.clientY); }, false);
  card.addEventListener('mousedown', function (e) { start(e.clientX, e.clientY); }, false);
  document.addEventListener('mousemove', function (e) { move(e.clientX, e.clientY); }, false);
  document.addEventListener('mouseup', function (e) { end(e.clientX, e.clientY); }, false);
  // Voice commands where the device supports them (Chrome on Android, PC).
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) {
    $('mic').hidden = false;
    $('mic').onclick = function () {
      var r = new SR(); r.lang = 'ar-EG'; r.maxAlternatives = 3;
      status('أَسْمَعُكَ: «أَرْسِلْ» · «ارْفُضْ» · «أَقْصَرُ» · «اسْتَوْضِحْ» · «اقْرَئِي»');
      r.onresult = function (ev) {
        var t = '', i; for (i = 0; i < ev.results[0].length; i++) t += ' ' + ev.results[0][i].transcript;
        if (/ارسل|أرسل|send/i.test(t)) act('send'); else if (/ارفض|رفض|refuse|no/i.test(t)) act('refuse');
        else if (/اقصر|أقصر|short/i.test(t)) act('shorter'); else if (/استوضح|اسأل|clarif/i.test(t)) act('clarify');
        else if (/اقرئي|اقرا|read/i.test(t)) $('say').onclick(); else status('لَمْ أَفْهَمْ؛ جَرِّبْ مَرَّةً أُخْرَى', true);
      };
      r.onerror = function () { status('لَمْ يَصِلْنِي صَوْتٌ', true); };
      r.start();
    };
  }
  if ('serviceWorker' in navigator) { try { navigator.serviceWorker.register('sw.js'); } catch (e) {} }
  render(); load(); setInterval(function () { if (!busy && !pending && !document.hidden) load(); }, 15000);
})();
</script>
</body>
</html>`
}
