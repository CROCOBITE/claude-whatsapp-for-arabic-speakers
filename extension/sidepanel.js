// The side panel: reads the feed from Salma at home (through the B5 doorway,
// with the device key) and puts a prepared reply in WhatsApp Web's box.
const L = self.SalmaLib
const $ = (id) => document.getElementById(id)
let cfg = { server: L.DEFAULT_SERVER, key: '' }
let timer = null
const drafts = {} // edits in the panel, by reply code (kept while the panel is open)

function msg(t, kind) { $('msg').textContent = t || ''; $('msg').className = kind || '' }
function state(t, kind) { $('state').textContent = t; $('state').className = 'pill ' + (kind || '') }
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e }

async function load() {
  const s = await chrome.storage.local.get(['server', 'key'])
  cfg = { server: L.serverOrigin(s.server) || L.DEFAULT_SERVER, key: L.validKey(s.key) ? s.key : '' }
  $('server').value = cfg.server
  $('setup').hidden = !!cfg.key
  if (cfg.key) refresh()
  else state('غَيْرُ مَرْبُوطَةٍ', 'bad')
}

async function refresh() {
  clearTimeout(timer)
  if (!cfg.key) return
  try {
    const r = await fetch(cfg.server + '/tv/ext/tasks', { headers: { Authorization: 'Bearer ' + cfg.key }, credentials: 'omit', cache: 'no-store' })
    if (r.status === 401) { state('المِفْتَاحُ مَرْفُوضٌ', 'bad'); msg('أَنْشِئْ مِفْتَاحًا جَدِيدًا مِنْ صَفْحَةِ حِسَابِكَ.', 'bad'); $('setup').hidden = false; return }
    if (r.status === 403) { state('وَضْعُ الخُصُوصِيَّةِ', 'bad'); render(null); return }
    if (r.status === 404) { state('مُوَضِّحُ المَهَامِّ مُطْفَأٌ', 'bad'); render(null); return }
    if (!r.ok) throw new Error('HTTP ' + r.status)
    const feed = await r.json()
    state('مُتَّصِلَةٌ · ' + new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }), 'ok')
    render(feed)
  } catch (e) {
    state('سَلْمَى فِي البَيْتِ لَا تُجِيبُ', 'bad')
  } finally {
    timer = setTimeout(refresh, document.hidden ? 120000 : 30000)
  }
}

function replyBox(card, reply, names) {
  const ta = el('textarea'); ta.value = drafts[reply.code] ?? reply.text
  ta.oninput = () => { drafts[reply.code] = ta.value }
  ta.setAttribute('aria-label', 'الرد المقترح')
  const row = el('div', 'row')
  const fill = el('button', '', 'ضَعْهُ فِي صُنْدُوقِ الرِّسَالَةِ'); fill.type = 'button'
  const copy = el('button', 'ghost', 'انْسَخْ'); copy.type = 'button'
  fill.onclick = () => putInBox(ta.value, names, false)
  copy.onclick = async () => { await navigator.clipboard.writeText(ta.value); msg('نُسِخَ الرَّدُّ.', 'ok') }
  row.append(fill, copy)
  card.append(ta, row)
}

function render(feed) {
  const list = $('list'); list.textContent = ''
  if (!feed) return
  for (const a of feed.acks || []) {
    const c = el('div', 'card wait')
    c.append(el('h2', '', '⚡ رَدٌّ سَرِيعٌ'), el('div', 'from', (a.chat.names[0] || '') + (a.chat.group ? ' 👥' : '')))
    replyBox(c, a, a.chat.names); list.append(c)
  }
  for (const t of feed.tasks || []) {
    const c = el('div', 'card' + (t.status === 'confirming' ? ' wait' : ''))
    c.append(el('h2', '', '📋 ' + (t.title || 'مُهِمَّةٌ')), el('div', 'from', (t.from ? t.from + ' · ' : '') + (t.chat.names[0] || '') + (t.chat.group ? ' 👥' : '')))
    const ul = el('ul', 'fields')
    for (const f of t.fields) { const li = el('li'); li.append(el('b', '', f.label + ': '), document.createTextNode(f.value)); ul.append(li) }
    c.append(ul)
    if (t.missing.length) c.append(el('div', 'miss', '❓ يَنْقُصُ: ' + t.missing.join('، ')))
    if (t.status === 'confirming') c.append(el('div', 'miss', '⏳ تَنْتَظِرُ تَأْكِيدَهُ'))
    if (t.reply) replyBox(c, t.reply, t.chat.names)
    list.append(c)
  }
  if (!list.firstChild) list.append(el('div', 'none', 'لَا مَهَامَّ مَفْتُوحَةً الآنَ ✨'))
}

async function putInBox(text, names, force) {
  const tabs = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' })
  if (!tabs.length) { msg('افْتَحْ WhatsApp Web فِي تَبْوِيبٍ أَوَّلًا.', 'bad'); return }
  const tab = tabs.find((t) => t.active) || tabs[0]
  let r
  try { r = await chrome.tabs.sendMessage(tab.id, { type: 'salma:fill', text, names, force }) } catch (e) { msg('أَعِدْ تَحْمِيلَ صَفْحَةِ WhatsApp Web ثُمَّ جَرِّبْ.', 'bad'); return }
  if (r && r.ok) { msg('✅ الرَّدُّ فِي الصُّنْدُوقِ. رَاجِعْهُ ثُمَّ اضْغَطْ «إِرْسَالٌ» بِنَفْسِكَ.', 'ok'); return }
  if (r && r.why === 'otherchat') {
    msg('المُحَادَثَةُ المَفْتُوحَةُ «' + (r.header || '؟') + '» لَيْسَتْ «' + (names[0] || '') + '». افْتَحِ الصَّحِيحَةَ، أَوْ:', 'bad')
    const force = el('button', 'ghost', 'ضَعْهُ هُنَا مَعَ ذَلِكَ'); force.type = 'button'; force.id = 'force'
    force.onclick = () => { force.remove(); putInBox(text, names, true) }
    $('msg').append(' ', force); return
  }
  if (r && r.why === 'notempty') { msg('صُنْدُوقُ الرِّسَالَةِ فِيهِ نَصٌّ؛ امْسَحْهُ أَوَّلًا.', 'bad'); return }
  msg('لَمْ أَجِدْ صُنْدُوقَ الرِّسَالَةِ. افْتَحْ مُحَادَثَةً.', 'bad')
}

$('gear').onclick = () => { $('setup').hidden = !$('setup').hidden }
$('save').onclick = async () => {
  const server = L.serverOrigin($('server').value), key = $('key').value.trim()
  if (!server) return msg('العُنْوَانُ يَجِبُ أَنْ يَبْدَأَ بِـ https://', 'bad')
  if (!L.validKey(key)) return msg('المِفْتَاحُ يَبْدَأُ بِـ slm_', 'bad')
  // Only our own server and WhatsApp Web are in the extension's host permissions.
  if (server !== L.DEFAULT_SERVER && !(await chrome.permissions.contains({ origins: [server + '/*'] }))) return msg('هَذَا العُنْوَانُ غَيْرُ مَسْمُوحٍ فِي الإِضَافَةِ.', 'bad')
  await chrome.storage.local.set({ server, key }); $('key').value = ''
  msg('حُفِظَ.', 'ok'); load()
}
$('forget').onclick = async () => { await chrome.storage.local.remove(['key']); cfg.key = ''; render(null); msg('نُسِيَ المِفْتَاحُ.', 'ok'); load() }
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh() })
load()
