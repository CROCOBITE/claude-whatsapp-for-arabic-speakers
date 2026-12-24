// CR-16: a wrong PC clock is measured against trusted servers and corrected in-process.
import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { checkClock, clockOffsetMs, decideOffset, installClock, measureOffset, pcNow, setClockOffset, uninstallClock, wasFixed } from '../clock.ts'

const H = 3600_000, OFF = 7 * H + 35 * 60_000
afterEach(() => uninstallClock())
const server = (offset: number) => async () => ({ headers: { get: () => new Date(pcNow() + offset).toUTCString() } })
const down = async () => { throw new Error('offline') }

test('Date is corrected, explicit dates are untouched', () => {
  const real = Date
  installClock(); setClockOffset(OFF)
  assert.ok(Math.abs(Date.now() - pcNow() - OFF) < 50)
  assert.ok(Math.abs(new Date().getTime() - pcNow() - OFF) < 50)
  assert.equal(new Date(0).toISOString(), '1970-01-01T00:00:00.000Z')
  assert.equal(new Date(2026, 11, 24).getDate(), 24)
  assert.equal(Date.UTC(1970, 0, 1), 0)
  assert.ok(new Date() instanceof Date && new Date() instanceof real)
  assert.ok(fs.statSync('.').mtime instanceof Date)
})

test('measure: reads the Date header; offline or no header gives null', async () => {
  const m = await measureOffset('https://x/', server(OFF))
  assert.ok(m !== null && Math.abs(m - OFF) < 2000)
  assert.equal(await measureOffset('https://x/', down), null)
  assert.equal(await measureOffset('https://x/', async () => ({ headers: { get: () => null } })), null)
})

test('decide: two servers must agree; one that says the PC is right wins', () => {
  assert.equal(decideOffset([OFF, OFF + 1000, null]), OFF + 500)
  assert.equal(decideOffset([OFF, null, null]), null, 'one server is not enough')
  assert.equal(decideOffset([OFF, 2 * OFF, -OFF]), null, 'they disagree')
  assert.equal(decideOffset([500, OFF, OFF]), 0)
  assert.equal(decideOffset([null, null, null]), null)
})

test('check: corrects, stays quiet on repeat, recovers when the PC is right, keeps the correction offline', async () => {
  installClock()
  const log: string[] = [], states: number[] = []
  let shifts = 0
  const o = (f: any) => ({ log: (m: string) => { log.push(m) }, onState: (s: any) => { states.push(s.offsetMs) }, onShift: () => { shifts++ }, fetch: f, hosts: ['a', 'b'] })
  assert.equal(await checkClock(o(server(OFF))), true)
  assert.ok(Math.abs(Date.now() - pcNow() - OFF) < 2000)
  assert.match(log[0], /7 h 35 min behind/)
  await checkClock(o(server(OFF)))
  assert.equal(log.length, 1)
  assert.equal(await checkClock(o(down)), false)
  assert.ok(clockOffsetMs() > 0, 'offline keeps what is known')
  await checkClock(o(server(0)))
  assert.equal(clockOffsetMs(), 0)
  assert.equal(shifts, 2)
  assert.equal(states.at(-1), 0)
})

test('a jump the size of the correction means the PC clock was fixed', () => {
  assert.equal(wasFixed(OFF, OFF), true)
  assert.equal(wasFixed(OFF / 2, OFF), false)
  assert.equal(wasFixed(0, 0), false)
})

test('panel: a card with the size of the error and a settings button', () => {
  const html = fs.readFileSync(path.join(import.meta.dirname, '..', 'windows', 'panel.html'), 'utf8')
  assert.match(html, /id="clock" hidden/)
  assert.match(html, /\/api\/clock-settings/)
})
