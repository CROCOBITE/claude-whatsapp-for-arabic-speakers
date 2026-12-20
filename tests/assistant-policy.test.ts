// Unit tests for the "assistant" DM policy decision (dmPolicy for senders who
// are not on the allowlist). Imports PURE modules only.

import test from 'node:test'
import assert from 'node:assert/strict'
import { unknownDmAction } from '../access-helpers.ts'

test('assistant policy holds DMs from unknown senders', () => {
  assert.equal(unknownDmAction('assistant', false), 'hold')
})

test('assistant policy never holds the bot\'s own account', () => {
  assert.equal(unknownDmAction('assistant', true), 'drop')
})

test('existing policies are unchanged', () => {
  assert.equal(unknownDmAction('pairing', false), 'pair')
  assert.equal(unknownDmAction('pairing', true), 'drop')
  assert.equal(unknownDmAction('allowlist', false), 'drop')
  assert.equal(unknownDmAction('disabled', false), 'drop')
})

test('an unknown policy value fails closed', () => {
  assert.equal(unknownDmAction('something-else' as any, false), 'drop')
})
