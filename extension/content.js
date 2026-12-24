// Runs on web.whatsapp.com only. It reads the open chat's title and puts text
// in the message box when the side panel asks. It NEVER presses Send, reads
// no messages and sends nothing anywhere.
;(function () {
  const L = self.SalmaLib
  function headerTitle() {
    const h = document.querySelector('#main header')
    if (!h) return ''
    const t = h.querySelector('span[dir="auto"][title], span[title][dir="auto"], span[dir="auto"]')
    return ((t && (t.getAttribute('title') || t.textContent)) || h.textContent || '').trim().split('\n')[0]
  }
  function composer() {
    return document.querySelector('#main footer [contenteditable="true"][role="textbox"]') ||
      document.querySelector('#main footer div[contenteditable="true"]')
  }
  function fill(text) {
    const box = composer()
    if (!box) return { ok: false, why: 'nobox' }
    if ((box.textContent || '').trim()) return { ok: false, why: 'notempty' }
    box.focus()
    // A paste keeps the line breaks and never sends (no Enter key).
    const dt = new DataTransfer(); dt.setData('text/plain', text)
    box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }))
    if (!(box.textContent || '').trim()) document.execCommand('insertText', false, text)
    return { ok: !!(box.textContent || '').trim(), why: 'filled' }
  }
  chrome.runtime.onMessage.addListener((m, _sender, reply) => {
    if (!m || typeof m !== 'object') return
    if (m.type === 'salma:where') { reply({ header: headerTitle() }); return }
    if (m.type === 'salma:fill' && typeof m.text === 'string' && m.text.length <= 4000) {
      const header = headerTitle()
      if (!m.force && !L.headerMatches(header, m.names)) { reply({ ok: false, why: 'otherchat', header }); return }
      reply({ ...fill(m.text), header })
    }
  })
})()
