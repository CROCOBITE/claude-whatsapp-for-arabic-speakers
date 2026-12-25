# Security review: 25 Dec 2026 (attacker's view)

**Scope:** every network surface and every path that can send or approve a message:
- the screen server (`tv.ts`, the home network, port 8787 and port 80);
- the swipe app (`app.ts`, `/tv/app/*`);
- the Windows panel (`windows/app.mjs`, `127.0.0.1:8790`);
- the sign-in gate (`gateway/`);
- the Caddy doorway;
- the Chrome extension;
- the agent's tools (`server.ts`);
- the dependencies.

**Method:**
- threat-model each surface;
- try the attacks with tests (`tests/app.test.ts`, `tests/tv*.test.ts`);
- run browser checks in Chromium;
- `npm audit`.

## Fixed in this review
| # | Severity | Finding | Fix | Test |
|---|---|---|---|---|
| S1 | **High** | At home the screen server is plain http. The swipe app sent its **app key in a header**, so anyone on the same Wi-Fi who captured one request could **send replies**. | The app **never sends its key**. Each request gets a one-time challenge (`/tv/app/challenge`, 60 s, used once) and sends `HMAC-SHA256(key, challenge.METHOD.path.body)`, written in ES5 so it runs on old phones without WebCrypto. A captured request can't be replayed or changed into another action. The bare key is accepted **only from the B5 tunnel** (Caddy at `10.66.0.1`, after Face ID). | `security: app requests need a fresh signed challenge…`, and the HMAC test against Node crypto |
| S2 | Medium | `update_profile_picture` and `send_voice_note` read **any file**, and the reply's file check only covered Salma's folder. A message crafted by a contact could talk the agent into sending SSH keys, browser cookies, `.env` files or Salma's own keys. | `secret-paths.ts` blocks secret places (SSH/cloud/GPG keys, browser profiles, credential stores, `.env`, private-key files, Salma's key and PIN files) in **every** file tool. Received media in the inbox can still be forwarded. | `security: file tools refuse places that hold secrets` |

## Fixed earlier today (1.25.1)
- **`list_drafts`:** scoped to one allowed chat.
- **`search_qa`:** applies the audience rules (contacts-only answers never reach non-contacts; nothing goes to groups).
- **The screen:** its key, PINs and archive ticket no longer appear in any URL.
- **Logs:** the screen key is no longer written to the log (1.24.2), and a test now stops any secret reaching a log line.

## Checked and fine
- **XSS:** every page builds message text with `textContent`, never `innerHTML` from data.
- **CSRF and DNS rebinding on the panel:**
  - `Host` must be `127.0.0.1:8790`;
  - POST needs `X-Salma: 1`;
  - `Sec-Fetch-Site` blocks other sites;
  - QR images cannot be loaded by other sites.
- **POST on the screen server:** allowed on `/tv/app/act` only, with a body of 2 KB at most and a custom header (a cross-site page would need a CORS preflight, which is never granted).
- **Sign-in gate:** passkey or password plus a recovery code, lockout, `__Host-` cookie, strict CSP, and device keys limited to `/tv/ext/*`.
- **Extension:** reads only the chat title, never presses Send, and stores no secrets except its own key.
- **Dependencies:** `npm audit` reports 0 known vulnerabilities (main and gateway).

## Accepted risks (documented, not fixed)
| Risk | Why accepted | Mitigation |
|---|---|---|
| Screen data (messages) crosses the home Wi-Fi over plain http | TV browsers reject self-signed certificates | WPA2/WPA3 Wi-Fi; privacy mode; outside the house only through B5 HTTPS |
| An attacker on the home network can lock the TV PIN and archive PIN by guessing wrong (5 tries in 10–15 min) | A deliberate brute-force guard | The screen cookie keeps already-linked screens working |
| The Windows update trusts the GitHub release (installer and checksum come from the same place) | A compromised GitHub account could replace both | Keep 2-step verification on the GitHub account; future: sign the installer |
| Prompt injection inside a task chat could shape an **automatic** reply to that same chat | Automatic mode is off until 10 training days, 10 approvals and the owner's command | Daily cap, quiet hours, owner notified of every automatic send, «مهام توقف» |

## Next review
Before B5 go-live (G1), on the real VPS, run `deploy/vps/check.sh`, an outside port scan and SSL Labs.
