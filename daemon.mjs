#!/usr/bin/env node

// Headless daemon: keeps WhatsApp connected without Claude Code.
//
//   node daemon.mjs [--dir <agent-folder>]
//
// Runs server.ts with WHATSAPP_DAEMON=1, which skips the MCP stdio handshake
// and the "Claude Code exited" watchdogs, and restarts it if it crashes
// (backoff 5 s → 60 s). Stop it with SIGTERM or Ctrl-C. Run it under launchd,
// systemd or Task Scheduler to start at boot (see docs/operations.md).
//
// It uses the same WhatsApp session folder a Claude Code session started in the
// same place would use (<dir>/.whatsapp with --dir). Only one process holds it at a time:
// while the daemon runs, a Claude Code session in that folder waits and takes
// over when the daemon stops.

import { existsSync } from 'fs'
import { spawn } from 'child_process'
import { dirname, join, resolve } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const dirAt = args.indexOf('--dir')
const explicitDir = dirAt >= 0 && args[dirAt + 1] ? resolve(args[dirAt + 1]) : undefined
const agentDir = explicitDir ?? process.cwd()

// Run tsx's CLI with this same Node binary. node_modules/.bin/tsx is a shell
// script that Windows cannot spawn directly (it needs tsx.cmd and a shell), so
// the daemon used to fail to start there.
const tsx = join(__dirname, 'node_modules', 'tsx', 'dist', 'cli.mjs')
if (!existsSync(tsx)) {
  process.stderr.write(`whatsapp daemon: dependencies missing, run \`npm install\` in ${__dirname}\n`)
  process.exit(1)
}

const log = (m) => process.stderr.write(`[${new Date().toISOString()}] whatsapp daemon: ${m}\n`)
let child = null
let stopping = false
let backoffMs = 5000

function start() {
  const startedAt = Date.now()
  child = spawn(process.execPath, [tsx, join(__dirname, 'server.ts')], {
    cwd: __dirname,
    stdio: ['ignore', 'inherit', 'inherit'],
    env: {
      ...process.env,
      WHATSAPP_DAEMON: '1',
      // Same folder resolution as a Claude Code launch: --dir wins, otherwise
      // the folder the daemon was started in (local install) or the global
      // ~/.claude/channels/whatsapp.
      ...(explicitDir ? { CLAUDE_PROJECT_DIR: explicitDir } : {}),
      CLAUDE_WHATSAPP_LAUNCH_CWD: agentDir,
    },
  })
  log(`started server (pid ${child.pid}) for ${agentDir}`)
  child.on('exit', (code, signal) => {
    child = null
    if (stopping) process.exit(0)
    // A run that lasted a while resets the backoff; a crash loop slows down.
    if (Date.now() - startedAt > 120000) backoffMs = 5000
    log(`server exited (${signal ?? `code ${code}`}), restarting in ${backoffMs / 1000}s`)
    setTimeout(start, backoffMs)
    backoffMs = Math.min(backoffMs * 2, 60000)
  })
}

function stop() {
  if (stopping) return
  stopping = true
  log('stopping')
  if (!child) process.exit(0)
  child.kill('SIGTERM')
  // The server releases its lock and exits within ~2 s; don't hang forever.
  setTimeout(() => { child?.kill('SIGKILL'); process.exit(0) }, 8000).unref()
}

process.on('SIGTERM', stop)
process.on('SIGINT', stop)
start()
