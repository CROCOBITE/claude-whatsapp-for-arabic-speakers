// Smoke test for the headless daemon: it must outlive a closed stdin (no
// Claude Code), hold the single-instance lock, and release it on SIGTERM.
// Spawns daemon.mjs against a temp agent folder; WhatsApp itself is never
// reached (no auth), the server just keeps retrying in the background.

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'

const root = path.resolve(import.meta.dirname, '..')
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
async function waitFor(cond: () => boolean, ms: number): Promise<boolean> {
  const end = Date.now() + ms
  while (Date.now() < end) { if (cond()) return true; await sleep(200) }
  return cond()
}
const alive = (pid: number) => { try { process.kill(pid, 0); return true } catch { return false } }

test('daemon survives without Claude Code and releases the lock on SIGTERM', { timeout: 60000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wa-daemon-'))
  const pidFile = path.join(dir, '.whatsapp', 'server.pid')
  const d = spawn(process.execPath, [path.join(root, 'daemon.mjs'), '--dir', dir], { stdio: ['ignore', 'ignore', 'pipe'] })
  let err = ''
  d.stderr.on('data', (b) => { err += b })
  try {
    assert.ok(await waitFor(() => fs.existsSync(pidFile), 30000), `no lock file; stderr:\n${err.slice(-800)}`)
    const serverPid = Number(fs.readFileSync(pidFile, 'utf8').split(/\s/)[0])
    assert.ok(serverPid > 0 && alive(serverPid))
    // stdin is closed from the start; a normal (Claude Code) launch would have
    // shut down by now. Wait past the 5 s parent watchdog too.
    await sleep(7000)
    assert.ok(alive(serverPid), 'server exited although it runs as a daemon')
    assert.ok(fs.readFileSync(path.join(dir, '.whatsapp', 'logs', 'system.log'), 'utf8').includes('daemon mode'))

    d.kill('SIGTERM')
    assert.ok(await waitFor(() => d.exitCode !== null, 15000), 'daemon did not stop')
    assert.ok(await waitFor(() => !alive(serverPid), 5000), 'server still running after stop')
    assert.ok(!fs.existsSync(pidFile), 'lock not released')
  } finally {
    if (d.exitCode === null) d.kill('SIGKILL')
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
