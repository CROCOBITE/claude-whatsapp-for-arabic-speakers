/**
 * Security review 25 Dec: places that hold secrets. The agent's file tools
 * refuse them, so a message crafted by a contact cannot talk it into
 * sending SSH/cloud/GPG keys, browser profiles, credential stores, .env
 * files, private-key files or Salma's own keys.
 */
import os from 'node:os'

const SECRET_DIRS = ['.ssh', '.aws', '.azure', '.gnupg', '.kube', '.docker', '.config/gcloud', '.claude', 'AppData/Roaming/Microsoft/Credentials', 'AppData/Local/Microsoft/Credentials', 'AppData/Local/Google/Chrome/User Data', 'AppData/Local/Microsoft/Edge/User Data', 'AppData/Roaming/Mozilla/Firefox', 'Library/Keychains', '.mozilla', '.config/google-chrome', '.config/chromium']
const SECRET_FILE = /(^|[\\/])(\.env(\..*)?|id_(rsa|dsa|ecdsa|ed25519)(\.pub)?|.*\.(pem|key|p12|pfx|kdbx)|\.netrc|\.npmrc|\.pypirc|\.git-credentials|credentials(\.json)?|tv-token|app-key|archive-pin|tv-pin|auth\.json)$/i
export function isSecretPath(real: string, home = os.homedir()): boolean {
  const norm = real.replace(/\\/g, '/').replace(/\/+/g, '/')
  const h = home.replace(/\\/g, '/').replace(/\/+/g, '/').replace(/\/$/, '')
  if (SECRET_FILE.test(norm)) return true
  return SECRET_DIRS.some((d) => norm.toLowerCase().startsWith(`${h}/${d}`.toLowerCase() + '/') || norm.toLowerCase() === `${h}/${d}`.toLowerCase())
}
