# Reviewer verdict (Opus pass), 2026-12-19

Inputs: 01-haiku-candidates.md (scout), 02-sonnet-shortlist.md (gatherer). Everything marked "verified" below was checked in this pass against the repo at /home/user/claude-whatsapp-for-arabic-speakers (v1.23.0, commit c506caf), the npm registry, or a local run. Items marked "from knowledge" were not re-checked online.

Verdict keys: ADOPT = add as a dependency. ADOPT-AS-TOOL = use outside the code (CLI, separate process, owner install, data/reference). BUILD = write ourselves. REJECT = do not use.

---

## 0. Repo facts that change the plan (verified)

| # | Fact | Evidence | Consequence |
|---|---|---|---|
| R1 | Block / unblock already exist as MCP tools. | server.ts:3593 `block_contact`, :3604 `unblock_contact` (both call Baileys `updateBlockStatus`). | Spam "block" step is a call to existing code, not a new pick. |
| R2 | ffmpeg is already used. | server.ts:5682-5703 `send_voice_note` converts to OGG Opus `-ac 1` (mono, 16 kHz), `ptt: true`. | Gatherer's "no ffmpeg code in repo" is wrong. Also: any stereo "radio" effect is **flattened to mono** on WhatsApp voice notes. Stereo only survives on the TV page (or if sent as a normal audio file, not ptt). |
| R3 | The 👍 relay is for Claude Code tool-permission requests only, in memory, 5-minute timeout. | server.ts:2497-2600 (`pendingPermissions` Map, `PERMISSION_TIMEOUT_MS = 5*60*1000`). | Cannot carry reply drafts that wait hours and must survive a restart. Reuse the emoji sets and owner checks; build a persistent `drafts` table. Also: the human-first gate must be enforced in plugin code (send path refuses to send to a non-owner chat without an approved draft id). Relying on Claude Code's permission prompt is not a guarantee, because the owner can "always allow" the `reply` tool. |
| R4 | Self-chat approvals are refused by design. | README.md:197, docs/access.md:338 ("use a separate owner number"). | If the plugin runs on the owner's personal number (needed to answer "on his behalf"), approvals with 👍 must come from a **second** WhatsApp number. Owner decision D1. |
| R5 | Unknown senders are dropped before indexing, and in `pairing` mode they get an automatic pairing-code reply. | server.ts:1598-1610 (`gate` → `drop` → return), :2358-2384 (pairing code sent). Also auto "composing" presence and ack reaction (:1612-1625). | Contradicts "human first" for strangers. Needs a new `assistant` DM policy: index and classify every DM, send nothing automatically, no presence/ack. |
| R6 | FTS5 exists but cannot match Arabic as written. | db.ts:134 `tokenize='porter unicode61'`. Local test: text «كَتَبَ الطالبُ» — query `كتب` → 0 hits, `كَتَبَ` → 1, `طالب` → 0, `الطالب` → 1. | Q&A matching needs a normalised search column (strip harakat and tatweel, unify أ إ آ → ا, ى → ي, ة → ه, optional «ال» strip). Porter is an English stemmer and does nothing for Arabic. |
| R7 | The Node floor in the README is already wrong. | `@whiskeysockets/baileys` (repo pulls `github:WhiskeySockets/Baileys`, master, unpinned; its package.json and npm 7.2.4 say `node >=20`); `better-sqlite3@12` engines `20.x-26.x`; local Node is 22.23.5. Node 18 (EOL 2025-04) and Node 20 (EOL 2026-04) are both out of support, from knowledge. | The "Vercel AI SDK needs 22 vs repo 18" conflict is not real: the repo already cannot run on 18. Set `engines: {node: ">=22"}`, fix the README badge, pin Baileys to a tag. |
| R8 | The plugin dies with Claude Code. | bootstrap.mjs: parent-death watchdog kills the server when Claude Code exits; only one process may hold the WhatsApp auth. | An always-on server + TV + car needs a **headless daemon mode** that runs without Claude Code, with a single-instance lock. Biggest hidden task. |
| R9 | The Salma skill is lesson narration, not reply writing. | SKILL.md rules 2 (waqf by sukun), 3 («يا [name]» (addressing the owner by name)), 8 (+30% length), 9 (JSON counts); voice via Python `edge-tts` on Windows. | Do not copy rules 1-9 verbatim as the reply prompt (gatherer's proposal). Written replies keep full i'rab endings (rule 1, 4-7); waqf-by-sukun (rule 2) belongs only in a TTS-only text transform. |

---

## 1. TV display

| Item | Verdict | Reason | Evidence |
|---|---|---|---|
| Own `dashboard.ts` on `node:http` + SSE + polling fallback | BUILD | Small, no framework, fits the repo. | No HTTP server in repo (grep `createServer`: none). |
| `better-sse` | REJECT | 40 lines by hand do it; Node 22-only dependency for nothing. | gatherer, npm. |
| mrifqidaffaaditya/WA-AKG (MIT) | ADOPT-AS-TOOL (UI reference only) | Next.js 16 + Prisma is far too heavy to import. | LICENSE read by gatherer. |
| OpenWA, wapi, amd-web-dashboard, YtvHomeApp | REJECT | Different architecture or no licence. | scout/gatherer. |

TV corrections and constraints:
- EventSource exists on every Tizen browser since 2017 models; the real limits are JS syntax (no optional chaining `?.` / `??` before Chromium 80, i.e. Tizen 2018-2021 sets) and memory. Ship ES2017, no build step, no CDN, no web fonts (embed one Arabic font file locally or use the TV's system font). Tizen-to-Chromium versions in the gatherer file are from memory, still unverified.
- Do not hard-code 1920 px. Android TV WebViews often report a 960x540 CSS viewport (device pixel ratio 2) on a Full HD panel. Use `vw`/`vh` and `clamp()`; test at 960x540 and 1920x1080. The same layout serves 30" and 50/55" (Samsung does not sell a 52" model; confirm the real size, it does not change the code).
- Kiosk: the Samsung browser sleeps, shows the URL bar and cannot auto-start. Options: (a) accept manual opening; (b) Tizen packaged web app (needs developer mode + Samsung certificate, 30-day dev cert renewal); (c) a cheap Android TV/Google TV stick with a kiosk browser. Recommend (a) for v1, (c) if they want it always on.
- Network: on the owner's PC the server binds the LAN address; Windows Firewall must allow the port. If the server is a cloud VPS the TV is not on its LAN: then it needs HTTPS and a long random token, not a 4-digit PIN. A PIN is acceptable only on a LAN, with attempt limiting (e.g. 5 tries then 5-minute lockout) and an HttpOnly cookie. Default: bodies hidden until PIN, as the gatherer proposed.
- Audio on TV: the page can play the stereo MP3 (this is where the "radio" sound is actually heard). Tizen blocks autoplay with sound until a key press; plan one "start" button press after load.

## 2. Human-first replies, clarifying questions, Q&A only

| Item | Verdict | Reason | Evidence |
|---|---|---|---|
| Persistent `drafts`, `qa_entries`, `pending_clarifications` tables in db.ts | BUILD | See R3. | server.ts:2497-2600. |
| Reuse `APPROVE_EMOJI`/`DENY_EMOJI`, `canApprovePermission`, `authorizeOwnerAction` | BUILD (reuse) | Already safe against `fromMe` and self-chat spoofing. | server.ts:2527, :2774-2787. |
| Q&A matching with FTS5 bm25 | BUILD, with normalised column | Current tokenizer misses Arabic (R6). | Local test above. |
| Store each Q&A answer **already in diacritized Fusha, approved once by the owner**, then send it verbatim | BUILD (key design) | Solves "never invent" and "precise i'rab" together: the LLM only chooses an entry, never rewrites the facts at send time. | Owner conditions. |
| Shiva-netizen/SmartReply-AI, ttsraja/wa-assistant-suite (MIT) | ADOPT-AS-TOOL (pattern reference) | Confirms draft→approve→send; per-contact policy idea. No code import. | LICENSE read by gatherer. |
| rokhawaja/..., Robinishear/..., jasondogbey/..., Santiago-Restrepo/... | REJECT | No licence. | |
| nanocoai/nanoclaw | REJECT | Container platform, wrong scale. | |

Contradiction to resolve: the owner chose "no reply without 👍" but also asked that the assistant ask the sender for missing details and answer from the Q&A database "in my place". Whether those two message kinds need 👍 is decision D2.

## 3. Importance and spam

| Item | Verdict | Reason | Evidence |
|---|---|---|---|
| VIP list → keywords → LLM score, unsure (0.35-0.65 or parse failure) = important | BUILD | Owner's own rule. Show the reason ("VIP", "keyword: عاجل", "AI 0.72") on the TV so the owner can see how it decides and correct it. | |
| `libphonenumber-js` (MIT) | ADOPT (small) | Number normalisation for the VIP list. Caveat: many JIDs are `@lid` and carry no phone number; resolve through the repo's `rememberLidMapping` first, and skip the country signal when unknown. | server.ts:1549-1566. |
| Baileys `updateBlockStatus` | ADOPT (already wired) | Reuse `block_contact` (R1). | server.ts:3593. |
| WhatsApp "report spam" from code | REJECT | Not in Baileys (gatherer grep); report from the phone instead. | |
| Hindi reply with police / "Indian high administrative court" threats | REJECT | No such court; a legal-sounding threat in the owner's name is a legal risk for him, and threats get the number reported, which is the main ban trigger. | from knowledge. |
| Firm, non-threatening fixed Hindi template (owner-approved once), then block | ADOPT (optional) | Meets the owner's wish to answer in Hindi without the threat. Default: block silently; the Hindi message only if the owner turns it on. | |
| noluyorAbi/..., Abi22719/..., NovaRenard/..., Spamdetector, DEVAKRISHNATR/... | REJECT | No licence, or English/SMS notebook models. | |

Ban risk (from knowledge, not re-verified): Baileys is an unofficial client and WhatsApp's terms forbid automated or bulk messaging through unofficial clients. Risk rises with: messages to people who never wrote first, many messages in a short time, recipients pressing "report", and new numbers. This design is low-volume and reply-only, which keeps risk modest, but it is never zero. Mitigations: owner-approved sending (already the plan), per-chat rate limit, no auto-reply to strangers (R5), no threats, and keep a backup of important chats. If the bot runs on the owner's main number, a ban costs him his main number: part of D1.

## 4. Fully diacritized Fusha with precise i'rab

| Item | Verdict | Reason | Evidence |
|---|---|---|---|
| Reply prompt built from Salma rules 1, 4, 5, 6, 7 (not 2, 3, 8, 9) | BUILD | R9. | SKILL.md. |
| Code validator: every Arabic word has harakat, no Latin, no digits, no doubled marks, final word of each sentence carries its case ending (not sukun) in the written text | BUILD | Cheap and deterministic. | |
| Second LLM "i'rab audit" pass on any non-Q&A text, then owner 👍 | BUILD | The real safety net is the audit + owner review. No model guarantees i'rab. | |
| TigreGotico/text2tashkeel (Apache-2.0) | REJECT for v1 (revisit later) | Adds Python; its ~2% DER is mostly on word-internal marks; case endings are where such models fail most, so a diff against the LLM would flag mostly noise exactly where we care. Python PyPI package lacks licence metadata. | gatherer, from knowledge. |
| abjadai/catt (Apache-2.0) | REJECT for v1 | PyTorch, model-weight licence unverified. | gatherer. |
| linuxscout/mishkal, PlanetBlindTech/barq (GPL-3.0) | REJECT | Legally usable as a separate process (no linking, no copying), but needs a Python/C++ runtime on every target (PC, server, TV host), and adds nothing over the LLM for i'rab. | LICENSE read by gatherer. |
| anasAsh/Sibawayh (MIT + Commons Clause) | ADOPT-AS-TOOL (owner's private install, optional) | Source-available, not open source: never bundle or copy into the MIT repo. Spelling/grammar checks only, no tashkeel. | gatherer. |
| CAMeL-Lab/camel_tools (MIT) | REJECT for v1 | Heavy data downloads. | |

Honest limit for the owner: the text will be very good, not guaranteed perfect. Q&A answers that he approved once are the only fully trusted text.

## 5. Salma voice, tajweed-like reading, stereo radio sound

| Item | Verdict | Reason | Evidence |
|---|---|---|---|
| `msedge-tts` 2.1.1 (MIT, node >=16) | ADOPT (zero-cost fallback) | Node-native, replaces the skill's Python `edge-tts`. Caveat: it uses the unofficial Edge read-aloud endpoint, which has broken before (Dec 2025 user-agent change) and accepts only `speak/voice/prosody`. | npm verified. |
| Official Azure Speech (`ar-EG-SalmaNeural`, key, free tier) via REST | ADOPT (primary, if the owner accepts a free Azure key) | **Correction to the gatherer:** the "no custom SSML" limit is a property of the free Edge endpoint only. The official service accepts `<break>`, per-word `<prosody>`, and `<phoneme>`/lexicons, which is what a tajweed-like planner needs (pauses at waqf, lengthened madd). Free tier size and SSML element list: from knowledge, verify before building. | Owner decision D4. |
| Python `edge-tts` (LGPLv3) | REJECT | Not needed with msedge-tts. | |
| `tajweed-highlight` (npm, MIT, no repository) | ADOPT-AS-TOOL (regex reference only) | Weak provenance; targets Uthmani Quran text. | gatherer. |
| Mushaf-Learning/quran-tajweed (MIT) | ADOPT-AS-TOOL (test data) | Known-answer data to test our madd/ghunna detector. | |
| kodepandai/colorful-quran, quranjson, cpfair/quran-tajweed, gorge-tts-arabic, Multilingual-TTS web app, hermes-discord-music | REJECT | Dead, no licence, or nothing reusable. | |
| Own `tajweed-plan.ts`: phrase split at waqf with true silence, waqf-by-sukun transform, madd lengthening, keep shadda for ghunna | BUILD | The only way to approach "reads like tajweed". Label it as an approximation: a general neural voice cannot produce true Quranic tajweed. Do not use the voice to recite Quran text. | |
| ffmpeg "radio" chains (gatherer ran both on ffmpeg 6.1.1) | ADOPT-AS-TOOL | Correct and runnable; ffmpeg is already a repo prerequisite (R2). Output stereo MP3 for TV/car; WhatsApp ptt will be mono (R2). Tune by ear on real Salma output; keep reverb light. | |

## 6. Claude / Gemini brain switch

What "switch to Gemini" can mean here (verified architecture: the plugin is an MCP server that pushes inbound messages into Claude Code through the experimental `claude/channel` capability, bootstrap.mjs):

| Option | What it is | Cost | Verdict |
|---|---|---|---|
| A. Assistant core in the plugin daemon, LLM behind a thin adapter (`brain.ts`, Claude or Gemini API by config) | Deterministic code does classify → Q&A → draft → 👍 → send; the LLM is called only for scoring, Q&A choice, Fusha writing and audit. Claude Code stays an optional console for the owner. | Needs API keys (Anthropic and/or Google), billed per use, separate from a Claude subscription. Works on any server, no Claude Code needed (with R8 daemon mode). | **ADOPT (recommended)** |
| B. Call the `claude -p` / `gemini -p` CLIs as subprocesses | Uses existing subscriptions. | Seconds per call, fragile output parsing, terms of use for automated use of a subscription need checking. | REJECT as default; maybe as a fallback. |
| C. Run the MCP server under Gemini CLI instead of Claude Code | Gemini CLI can load MCP tools but not the Claude-only channel push, so inbound messages would never arrive. | — | REJECT |

Adapter libraries: `ai` 7.1.15 + `@ai-sdk/anthropic` + `@ai-sdk/google` (Apache-2.0, node >=22) are acceptable once the floor is 22 (R7). Recommendation: a thin adapter over the two official SDKs (`@anthropic-ai/sdk`, `@google/genai`, Apache-2.0) with JSON-schema output, because only two providers and three call shapes are needed. Either choice is fine licence-wise. REJECT gateway providers (AIhubmix, uplinkswitch, LiteLLM): private messages would pass through a third party.

## 7. Claude Code skills and plugins

| Item | Verdict | Reason |
|---|---|---|
| New repo skill `skills/arabic-reply/SKILL.md` derived from the owner's Salma skill (reply rules only) and a separate TTS section | BUILD | Plugin must not depend on a private path; see R9. |
| anasAsh/Sibawayh | ADOPT-AS-TOOL (owner's choice) | Commons Clause. |
| whatsapp-impersonate, zernio-api, dga-kit, claude-code-rtl-plugin, ai-skills, awesome-claude-code | REJECT | Riskier design, hosted API, unrelated, or index only. |

## 8. Apple CarPlay

| Item | Verdict | Reason |
|---|---|---|
| Native CarPlay app | REJECT | Messaging CarPlay apps need Apple's entitlement. |
| Siri reading WhatsApp in CarPlay | ADOPT-AS-TOOL (docs only) | Works today. Caveat from R4: Siri reads messages that arrive on the phone in the car. If the bot runs on the owner's main number, its outgoing replies are "from me" and Siri will not read them; only the second (owner) number receives the bot's draft/approval messages, so that second number should be on the phone in the car. Voice approval: the owner can dictate "yes <id>" (the text path already exists, server.ts `parsePermissionReply`). |

---

## Corrections to the earlier files

1. Gatherer: "NOT in the repo: any ffmpeg code" — wrong; `send_voice_note` uses ffmpeg (R2).
2. Gatherer: Baileys `updateBlockStatus` listed as a new pick — it is already exposed as `block_contact`/`unblock_contact` (R1).
3. Gatherer: Baileys version given as npm 7.2.4 — the repo installs unpinned GitHub master (package.json). Pin it.
4. Gatherer: "Node 22 vs repo Node 18" — the repo already needs Node >=20 (Baileys, better-sqlite3 12); 18 and 20 are end-of-life. Move to 22; no real conflict (R7).
5. Gatherer: "reuse APPROVE_EMOJI and the yes <id> parser for 👍" — the emoji sets yes, the in-memory 5-minute relay no (R3). Owner approval also needs a second number (R4).
6. Gatherer: "FTS5 bm25 … the repo already has the machinery" — the tokenizer fails on Arabic with harakat and «ال» (R6, local test).
7. Gatherer: "reuse Salma rules 1-9 verbatim" — rules 2, 3, 8, 9 are wrong for written replies (R9).
8. Gatherer: "tajweed cannot be done with SSML" — true only for the free Edge endpoint, not official Azure Speech (section 5).
9. Gatherer: ptt send as stereo 48 kHz Opus — the repo's voice-note path is mono 16 kHz; stereo is lost on WhatsApp (R2).
10. Gatherer: fixed 1920x1080 px layout — use viewport units; Android TV often reports 960x540 CSS px.
11. Gatherer: text2tashkeel as a diff verifier — low value for case endings; deferred.
12. Gatherer: libphonenumber country signal — fails on `@lid` JIDs unless mapped first.
13. Both files missed: unknown senders get an automatic pairing reply and are not indexed (R5), and the plugin cannot run without Claude Code (R8). Both block the owner's requirements.
14. Scout: "Samsung 52-inch" — no such Samsung size; confirm 50" or 55" (no code impact).

## Decisions the owner must make (5)

| # | Decision | Recommendation |
|---|---|---|
| D1 | Which WhatsApp number runs the assistant, and which number approves with 👍? | Assistant on the owner's main number (so it answers "in his place"); approvals from a second number (a second SIM or a WhatsApp Business number on the same phone). Self-chat approvals are refused by the plugin for safety. Accept that a WhatsApp ban, if it ever happens, hits the main number; keep volume low. |
| D2 | Do clarifying questions and Q&A answers need 👍 each time? | v1: yes for everything (one 👍 per message, can approve several from one list). Later, per entry: the owner may mark a Q&A answer or a clarifying-question template "auto-send", since he wrote it himself. Anything the AI composes always needs 👍. |
| D3 | Spam: what is sent before blocking? | Block silently by default. Optional: one fixed, firm Hindi message without police or court threats, approved once. No threats. |
| D4 | Voice service | Official Azure Speech free tier (needs a free Azure key) for the tajweed-like pauses and lengthening; the free Edge voice as a fallback with plain pauses only. |
| D5 | Brain and where it runs | Option A: always-on daemon on the owner's PC first (TV on the same home network), Claude API by default with a one-line switch to Gemini; needs API keys. Move to a server later with HTTPS + token for the TV. |

## Revised effort / risk weights per task (1-100)

| # | Task | Effort | Risk | Note |
|---|---|---|---|---|
| T0 | Node 22 floor, `engines`, pin Baileys tag, README badge | 5 | 10 | Do first. |
| T1 | Headless daemon mode (runs without Claude Code, single-instance lock, Claude Code optional) | 30 | 45 | R8; prerequisite for TV, server, car. |
| T2 | `assistant` DM policy: index and classify all DMs, no pairing reply, no presence/ack to strangers | 20 | 40 | R5; touches the security gate, needs tests. |
| T3 | Persistent drafts + 👍 approval from the owner number, send-path enforcement, audit log | 35 | 45 | R3, R4. |
| T4 | Q&A database (Fusha answers approved once), Arabic-normalised FTS, matcher threshold, clarification loop (max 2 rounds, then escalate) | 35 | 50 | R6. |
| T5 | Importance cascade (VIP, keywords, LLM score, unsure = important) with visible reasons | 25 | 35 | |
| T6 | Spam flow: owner marks number → optional fixed Hindi text → `block_contact`, rate guard | 10 | 30 | Ban/legal risk handled by D3. |
| T7 | Brain adapter Claude/Gemini (JSON output, timeouts, keys from env, config command) | 20 | 25 | Option A. |
| T8 | Fusha reply pipeline: prompt, code validator, i'rab audit pass | 25 | 60 | Quality can never be guaranteed; owner 👍 is the last check. |
| T9 | TV dashboard: http + SSE + polling fallback, ES2017, RTL, viewport units, PIN with lockout, hidden bodies | 30 | 30 | Test on a real Tizen TV early. |
| T10 | Voice: Azure/Edge TTS, tajweed-like planner, waqf transform, ffmpeg radio chain, TV playback | 35 | 65 | Highest uncertainty (by-ear tuning, unofficial Edge endpoint). |
| T11 | CarPlay via Siri: docs and the second-number setup | 3 | 10 | |
| T12 | Docs, tests, repo skill `arabic-reply`, GitHub release | 15 | 10 | |

Suggested order: T0 → T1 → T2 → T3 → T4 → T7 → T5 → T8 → T6 → T9 → T10 → T11/T12.
