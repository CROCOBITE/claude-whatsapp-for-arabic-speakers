// Gateway admin, run on the VPS by the owner (over SSH):
//   npm run init            → prints a one-time setup link (30 minutes)
//   node --experimental-strip-types cli.ts reset   → forget password, passkeys and codes
import path from 'node:path'
import { loadStore, saveStore, newSetupToken, emptyStore, isSetUp } from './auth.ts'

const dir = process.env.SALMA_GW_DIR || '/var/lib/salma-gateway'
const rpId = process.env.SALMA_GW_RPID || 'whatsupsalma.crocobite.com'
const file = path.join(dir, 'auth.json')
const cmd = process.argv[2]

if (cmd === 'init') {
  const s = loadStore(file)
  if (isSetUp(s) && !process.argv.includes('--again')) {
    console.log('Already set up. To start over: cli.ts reset, then init. To add a passkey, sign in and use the account page.')
    process.exit(1)
  }
  const t = newSetupToken(s)
  saveStore(file, s)
  console.log('Open this link on your iPhone within 30 minutes (it works once):')
  console.log(`https://${rpId}/setup?t=${t}`)
} else if (cmd === 'reset') {
  saveStore(file, emptyStore())
  console.log('Sign-in data cleared. Restart the gateway, then run init.')
} else {
  console.log('Usage: cli.ts init | reset')
  process.exit(2)
}
