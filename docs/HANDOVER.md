# Salma — engineering handover · تَسْلِيمُ المَشْرُوعِ

*CrocoBite LLC · 25 Dec 2026, end of sprint 2 · Read this first in every new session, then [pm/project-control.md](pm/project-control.md) (baselines, milestones, CRs, logs), [pm/NEXT-SESSION.md](pm/NEXT-SESSION.md) and [pm/board.md](pm/board.md).*

---

## 1. What Salma is
A personal assistant on the owner's **own Windows PC**, linked to his **own WhatsApp** (Baileys, linked-device protocol).
- It reads messages, ranks them, and prepares replies.
- It **never sends without the owner's approval** (human first).
- It shows everything on a TV, a phone, an installable swipe app, and a Chrome extension at work.
- From January it is reachable from anywhere through `whatsupsalma.crocobite.com`, while the **data stays on the PC**.

The project is MIT-licensed and offered as a waqf. The repository is **public**.

## 2. Architecture

```
                         ┌──────────────── Home PC (Windows) ──────────────────────────────┐
 WhatsApp servers ◀────▶ │ Baileys link ─▶ server.ts (daemon, MCP tools, rules, drafts)     │
                         │                   │  ├─ db.ts: SQLite + FTS5 (archive, drafts,    │
                         │                   │  │   Q&A, tasks) — the ONLY copy of the data  │
                         │                   │  ├─ brain.ts: model of the owner's choice     │
                         │                   │  │   (tool-less: answer/question/draft/none)  │
                         │                   │  ├─ tasks.ts: task clarifier (CR-15)          │
                         │                   │  └─ voice-khataba.ts: Edge TTS «Salma»        │
                         │ tv.ts  :8787/:80 (home network only) ── screen, archive, app      │
                         │   ├─ /tv/        read-only screen (screen cookie)                 │
                         │   ├─ /tv/archive PIN + per-chat PIN (headers)                     │
                         │   ├─ /tv/ext/*   tasks feed (extension, via B5)                   │
                         │   └─ /tv/app/*   swipe PWA; acts only with a signed challenge     │
                         │ windows/app.mjs 127.0.0.1:8790 — panel (easy UI, CR-18/19)        │
                         │ WireGuard client 10.66.0.2 ─────────────┐ (PC dials out)          │
                         └─────────────────────────────────────────┼────────────────────────┘
                                                                   │ encrypted tunnel
 iPhone / laptop / any phone ──HTTPS──▶ VPS in Cairo (Link Datacenter): Caddy ─ gateway/ (Face ID
 Chrome extension at work ────HTTPS──▶   passkey, password+recovery code) ─ WireGuard 10.66.0.1
                                          The VPS stores NO messages.
```

| Module | Role |
|---|---|
| `server.ts` | WhatsApp link, rules, drafts, owner commands, brain queue, MCP tools, screen wiring |
| `tv.ts` | The screen HTTP server (GET only, except `POST /tv/app/act`) and the screen page (ES5) |
| `app.ts` | The swipe PWA page (ES5), manifest, service worker, signing helpers |
| `tv-archive.ts` | Archive view and PIN lock for the screen |
| `tasks.ts` | Task clarifier, per-person training, automatic-send gate |
| `drafts.ts` | Draft store and owner-command parsing |
| `qa.ts` | Approved answers, audience rules |
| `secret-paths.ts` | Paths the file tools must refuse |
| `gateway/` | The B5 sign-in gate (WebAuthn passkeys, scrypt, recovery codes) |
| `deploy/` | VPS setup, WireGuard, Caddyfile, G1 check script |
| `windows/` | Panel, installer, hidden launcher (`salma.vbs`) |
| `extension/` | Chrome extension (B6), developer mode |
| `docs/` | Handbook, PM files, handoffs, security review |

## 3. Security architecture (defence in depth)

| Layer | Control |
|---|---|
| **Human first** | Every outgoing message is a draft approved by the owner (👍, «نعم CODE», a swipe right after 5 s). The only automatic path is CR-15, which stays off until 10 training days, 10 approvals and the owner's command, with a daily cap and quiet hours. |
| **Data location** | Messages live only in SQLite on the PC. The VPS is a stateless doorway. |
| **Network** | The screen server accepts home-network addresses only. The panel listens on loopback only, with Host and `Sec-Fetch-Site` checks. The VPS firewall allows 22, 80, 443 and 51820/udp only. The tunnel reaches the PC only. |
| **Identity** | The owner uses a Face ID passkey, or a password **and** a one-time recovery code. Lockout is 5 tries in 15 min. Sessions last 12 h in a `__Host-` cookie. |
| **Separate keys** | The screen key (shows only), the archive PIN, a per-chat PIN, the app key (acts), and extension device keys (`/tv/ext/*` only, 90 days, revocable). All are compared timing-safe and stored mode 600, or as hashes on the VPS. |
| **No secrets on the wire or in logs** | The screen key is swapped for an HttpOnly cookie and never appears in URLs. PINs and tickets travel in headers. The app key is never sent: requests sign a one-time challenge with HMAC-SHA256. An automated test fails if a log line contains a secret. |
| **Agent tools** | Chats are allow-listed. `list_drafts` and `search_qa` are scoped to the chat being answered. Secret paths are refused by every file tool. |
| **Web pages** | Strict CSP. Data is rendered with `textContent` only. ES5 for old devices. No third-party scripts. |
| **Supply chain** | Pinned dependencies, `npm audit` at 0, CodeQL on every PR, installer checksum verified before running. |
| **Privacy** | No names, numbers or workplace details in this public repository. Anonymized use cases only. The owner's PMO work goes to a **private** repository. |

Full findings and accepted risks: [security-review-2026-12-25.md](security-review-2026-12-25.md).

## 4. Mandatory security process for every change
1. **Definition of Ready:** state what new data travels over the network, and how it is protected on **plain http (home)** and on **HTTPS (B5)**; who can call the feature; which key or PIN it needs.
2. **Design before code** for anything the owner sees: show a mock-up and get approval.
3. **While coding:**
   - nothing secret in URLs or logs;
   - `textContent` only;
   - timing-safe comparisons;
   - limited request bodies;
   - same-origin custom headers for any POST;
   - new file tools call `assertSendable`.
4. **Tests:** a focused test for each security rule, plus `npm test`, `gateway` tests, and the esbuild bundle check.
5. **Attacker's view before merge:** how would someone on the same Wi-Fi, a malicious web page, a crafted WhatsApp message, or a stolen device misuse this? Fix it or document it as an accepted risk.
6. **`npm audit`**, CodeQL green, and a Windows smoke test, then a draft PR. Merge only after the owner asks or approves. Publish a release only after the owner's explicit "publish".
7. **Privacy check:** `git grep` the change for names, phone numbers and workplace terms before pushing.

## 5. Where things stand (25 Dec 2026)
- **Released:** Windows **1.26.2** on `windows-preview` (26 Dec: Cowork fixes; read-aloud tells you when there is no Arabic voice, 🆘 icon). Before that, 1.26.1 (easy panel, dark and light mode, read-aloud, the swipe app, two security reviews). Tests: 271 main + 17 gateway.
- **B0** (WhatsApp, voice, TV, Siri): built. Device tests T1–T9 are pending. Review **1 Jan**, sign-off **15 Jan 2027**.
- **B5** (`whatsupsalma.crocobite.com`): gate, tunnel, Caddy and G1 checks are ready, and the VPS is bought. **Deploy Sun 27 Dec** (`deploy/README.md`). Go-live **18 Jan**.
- **B6** (work): the Chrome extension (developer mode), the screen's «📋 المَهَامُّ» tab, and the swipe app. No Web Store, by the owner's decision.
- **The owner's PC:** Cowork installed **1.26.1** unattended on 26 Dec (most checks passed). The 1.26.2 update prompt is `handoffs/2026-12-26-cowork-unattended-1.26.2.md`; its report `salma-1.26.2-report.md` is expected. **Owner steps open:** network to **Private** (Windows blocks the TV and phone), Claude desktop sign-in (for log counts), PC clock (24 h slow), TV, iPhone and Android tests.
- **Blockers:** no brain-model key yet (decide 28 Dec), so CR-15 questions and the app's "shorter" and "clarify" can't run for real.
- **The CR register** is `pm/status.md`. The latest are CR-18 (easy panel), CR-19 (dark/light and read-aloud) and CR-20 (swipe app, PWA).

## 6. Not done, and why
| Item | Status |
|---|---|
| Native Android **.apk** | Not built. The owner chose the PWA (CR-20), which installs from the browser on any Android. An .apk (a Trusted Web Activity wrapper) needs B5's HTTPS domain live, Digital Asset Links on that domain, and a signing key; it is possible after 18 Jan as its own CR. |
| Chrome Web Store | Dropped by the owner; the publish workflow stays unused. |
| PMO work in a private repository | Planned for **Sun 27 Dec**, with numbers and internal details removed. |
| Signed Windows installer | Accepted risk; backlog. |

## 7. First steps for the next session
1. Read this file, [pm/NEXT-SESSION.md](pm/NEXT-SESSION.md) and [pm/board.md](pm/board.md).
2. Ask the owner for **Cowork's 1.26.2 report** (`salma-1.26.2-report.md`) and fix what it finds. Check I8: no draft since 24 Dec, probably because no model is attached.
3. **Sun 27 Dec:**
   - B5 deploy with the owner, following `deploy/README.md`, then `deploy/vps/check.sh`;
   - set `SALMA_TV_KEY` and `SALMA_APP_KEY` on the VPS over SSH, never in chat;
   - set up the private PMO repository.
4. **28 Dec:** the owner chooses the brain model.
5. Before **1 Jan:** device tests T1–T9, and the swipe app on a real Android phone.
6. **Keep the scope freeze until 1 Jan:** only fixes, deploy and tests. New ideas go to the backlog.

## 8. The owner's working rules
- Begin with «السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللهِ وَبَرَكَاتُهُ». Reply in **Fusha with full tashkeel**.
- **PMBOK 8 / PMP:** charter, baselines, CRs, critical path, retrospectives.
- **Human first:** design before code; every feature is a CR the owner approves.
- When the owner writes "Claude", ask clarifying questions first.
- **Never:** use Azure DevOps or company systems or skills; send WhatsApp messages yourself; publish without the owner's "publish"; put his name, numbers or workplace in the public repository; paste keys in chat.
- **Tooling:**
  - GitHub through `gh api` REST only;
  - tests in `tests/*.test.ts` are gitignored, so add them with `git add -f`;
  - the critical path comes from `docs/pm/tools/critical-path-gen.py`;
  - Cowork handoffs live in `docs/handoffs/`, and steps Cowork cannot do are marked **OWNER**.
