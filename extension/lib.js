// Shared helpers (side panel, content script and tests). No network, no DOM.
;(function (root) {
  const MARKS = /[\u064B-\u0652\u0670\u0640\u200E\u200F\u2066-\u2069]/g
  /** For comparing chat names: no tashkeel, one alef/ya/ta form, lower case, single spaces. */
  function normName(s) {
    return String(s || '').replace(MARKS, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase()
  }
  /** Is the chat open in WhatsApp Web one of the task's chat names? */
  function headerMatches(header, names) {
    const h = normName(header)
    if (!h) return false
    return (names || []).some((n) => { const x = normName(n); return x.length >= 2 && (h === x || h.startsWith(x + ' ') || x.startsWith(h + ' ')) })
  }
  /** Only https (http://localhost and 127.0.0.1 for testing). Returns the origin or null. */
  function serverOrigin(u) {
    try {
      const url = new URL(String(u || '').trim())
      if (url.protocol === 'https:' || (url.protocol === 'http:' && /^(localhost|127\.0\.0\.1)$/.test(url.hostname))) return url.origin
    } catch (e) {}
    return null
  }
  function validKey(k) { return /^slm_[A-Za-z0-9_-]{40,}$/.test(String(k || '').trim()) }
  const api = { normName, headerMatches, serverOrigin, validKey, DEFAULT_SERVER: 'https://whatsupsalma.crocobite.com' }
  root.SalmaLib = api
  if (typeof module !== 'undefined') module.exports = api
})(typeof self !== 'undefined' ? self : globalThis)
