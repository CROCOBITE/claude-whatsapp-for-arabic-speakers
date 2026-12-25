// Definition of Done v2 (retrospective 24 Dec, A2): no key, PIN or token may
// reach a log line. Device report 24 Dec found the screen key in daemon.log.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const FILES = ['server.ts', 'tv.ts', 'tasks.ts', 'tv-archive.ts', 'windows/app.mjs', 'gateway/server.ts', 'daemon.mjs']
const SECRET = /\$\{\s*(token|pin|archivePin|tvToken|key|apiKey|secret|password|t\.value)\s*\}/
const LOGGING = /(syslog|console\.(log|error|warn|info)|process\.std(err|out)\.write|\blog\??\.?\(|audit\(|opts\.log\?\.\()/

test('no log line interpolates a secret (key, PIN, token, password)', () => {
  const bad: string[] = []
  for (const f of FILES) {
    if (!fs.existsSync(new URL(`../${f}`, import.meta.url))) continue
    const lines = fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').split('\n')
    lines.forEach((l, i) => { if (LOGGING.test(l) && SECRET.test(l)) bad.push(`${f}:${i + 1}: ${l.trim().slice(0, 120)}`) })
  }
  assert.deepEqual(bad, [])
})

test('the 1.24.1 leak is fixed and the old key is replaced once', () => {
  const s = fs.readFileSync(new URL('../server.ts', import.meta.url), 'utf8')
  assert.ok(!s.includes('/tv/?k=${token}'), 'the full screen link is never printed')
  assert.match(s, /tv-token\.rotated-1\.24\.2/)
  assert.match(s, /split\(old\)\.join\('\[hidden\]'\)/, 'the old key is hidden in the old log')
})
