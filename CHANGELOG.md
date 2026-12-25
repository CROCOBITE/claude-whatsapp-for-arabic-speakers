# Changelog

## [Unreleased]

## [1.26.2] — 26 Dec 2026

From Cowork's unattended test of 1.26.1 on the owner's PC:
- **Read aloud tells you when there is no Arabic voice.** Chrome on some PCs has none, so the button used to stay silent. The panel now shows a sentence: open it from Salma's icon (Edge has Arabic voices), or add one in Windows settings. The screen and the swipe app say so too. Voices are loaded early, so the first press works.
- **The «عِنْدِي مُشْكِلَةٌ» tile shows 🆘** instead of 🛟, which older Windows draws as an empty square.

## [1.26.1] — 25 Dec 2026

### Security review, 25 Dec (`docs/security-review-2026-12-25.md`)
- **High:** the swipe app no longer sends its key over the home Wi-Fi. Each request signs a one-time server challenge (HMAC-SHA256 in ES5, so it works on old phones), so captured requests cannot be replayed or changed. The bare key is accepted only from the B5 tunnel (Caddy, after Face ID).
- **Medium:** every agent file tool now refuses secret places (keys, credentials, browser profiles, `.env`, Salma's own key files). Received media can still be forwarded.

## [1.26.0] — 25 Dec 2026

### Salma on every device: the swipe app (CR-20, approved 25 Dec)
- **An installable web app** at `/tv/app/` (at home), and at `whatsupsalma.crocobite.com/tv/app/` after Face ID, once B5 is live. It works on PCs, laptops and every phone, including old and low-cost ones: plain ES5, XHR, touch plus mouse plus keyboard, no frameworks, about 20 KB, with the manifest, icons and an offline shell.
- **One reply per card:**
  - **swipe right** to send (with 5 seconds to undo);
  - **swipe left** to refuse;
  - **swipe up** for a new, shorter draft;
  - **swipe down** to ask the sender a clarifying question before a task is made.

  Buttons, arrow keys and voice commands («أَرْسِلْ / ارْفُضْ / أَقْصَرُ / اسْتَوْضِحْ / اقْرَئِي») do the same. 🔊 reads the card aloud; ☀️/🌙 switches light and dark.
- **Security:**
  - acting needs a separate **app key**, never the TV key;
  - at home, the key comes from the panel's QR after `#`, so it is never sent to the server or logged, and it is kept on the device;
  - from outside the house, Caddy adds it only after a full Face ID session;
  - actions go through the normal draft path («نعم/لا CODE»); "shorter" and "clarify" make a new draft that still needs a swipe to send.
- **Panel:** a «👆 تَطْبِيقُ السَّحْبِ» QR on the phone page. **VPS:** `SALMA_APP_KEY` in `/etc/caddy/salma-tv.env`.

### Dark and light mode, and read-aloud everywhere (CR-19, approved 25 Dec)
- **Windows panel:** a ☀️/🌙 button switches between Light Golden Morning and Dark Golden Night. The choice is remembered, and the first time it follows Windows. «🔊 اقْرَئِي لِي» now also reads the settings page.
- **TV and phone screen:**
  - a light mode on top of the existing dark design, with a ☀️/🌙 button in the bar; remembered, and the first time it follows the device;
  - «🔊 اقْرَئِي» reads the open section aloud (Salma's voice if the browser has it, otherwise an Arabic voice), or says only that privacy mode is on.

## [1.25.1] — 25 Dec 2026

### Security fixes (findings from the code review)
- **`list_drafts`** now needs a `chat_id`, which is checked against the allowed chats. It lists only that chat's drafts (`DraftStore.listForChat`), never every chat's.
- **`search_qa`** now needs a `chat_id` and applies the audience rules: contacts-only answers are never returned for a non-contact, and nothing is returned for a group, so approved answers still never go to groups. The filter runs before the result limit (`qaVisibleTo`, which matches `qaSendCheck`).
- **The screen:**
  - the key is no longer accepted in any sub-resource URL (state, sound, archive, tasks);
  - a link with `?k=` (the panel QR) is exchanged once for an HttpOnly, SameSite=Strict cookie, then redirected without the key;
  - the TV PIN, the archive PIN and the archive ticket travel in request headers, not URLs;
  - the cookie is `Secure` behind HTTPS (B5).

  LAN screens stay on plain http, because TV browsers reject self-signed certificates; the HTTPS route from outside the house is B5.

## [1.25.0] — 25 Dec 2026

### An easy panel for older users (CR-18, approved 25 Dec)
- **No black window.** Salma starts hidden through `windows/salma.vbs`, used by every shortcut and by the restart after an update. The panel opens as its own app window (Edge app mode) and can be closed while Salma keeps running. ⚙️ Settings → «أَغْلِقْ سَلْمَى تَمَامًا» stops her.
- **A new panel layout:**
  - light colours and large text (22 px, with «أ+» for 26 and 30 px, remembered);
  - a big status card (green «سَلْمَى تَعْمَلُ» / red «مُتَوَقِّفَةٌ», with one ⏸/▶ button);
  - four big tiles: TV, phone, old messages, «عِنْدِي مُشْكِلَةٌ»;
  - every task on its own page with numbered steps and a big «رُجُوعٌ» button;
  - technical details moved to ⚙️ Settings.
- **«🔊 اقْرَئِي لِي»** reads the screen aloud, using Salma's voice when the browser has it.
- **Fixed:** the old panel defined `$` inside one scope but used it in the archive-PIN and network-check code outside it, so those parts failed («`$` is not defined»). This was why the network box never appeared on the owner's PC. Everything now runs in one scope.

## [1.24.2] — 25 Dec 2026

Fixes from the device report of 24 Dec (retrospective action A1), and the first Definition of Done v2 check (A2).
- **Security:** the full screen link with its key is no longer written to `daemon.log`. The old key is **replaced once** and hidden in the old log. Link the TV again with the PIN, and the phone with the panel QR.
- **Network check:** two separate queries, side by side, with a 40 s limit, because the combined query timed out after 10 s on the owner's PC. The box shows «جَارٍ فَحْصُ الشَّبَكَةِ…» at once, and shows an error message if the check fails.
- **Panel:** opening it from a link (a top-level navigation to `/`) is allowed again; data and the archive still answer only the panel's own page.
- **Update text:** «بِضْعَ دَقَائِقَ (نَحْوَ ٦)» instead of «دَقِيقَةً».
- **Web Store tile:** the icon is embedded, so it no longer shows a broken image.
- **New test:** no log line may contain a key, PIN, token or password.

### The tasks tab on the screen (B6 without the Web Store)
- **«📋 المَهَامُّ»** on the TV, phone and `whatsupsalma` screen shows the open tasks, what each lacks, and the prepared replies, each with a copy button. It reads the same feed as the Chrome extension and sends nothing; you paste the reply into WhatsApp Web yourself.

## [1.24.1] — 24 Dec 2026

### From the CR-15 setup report (24 Dec)
- **Instant replies:** at most one pending per chat. Each now expires after 10 minutes, so a late 👍 cannot send a stale "on it". None is proposed for a burst that is only a link, dots or question marks.
- **Panel:** a real **Stop / Start** button (asks before stopping); the status shows «مُتَوَقِّفٌ» whenever the assistant is not running.

## [1.24.0] — 24 Dec 2026

The archive tab, the task clarifier, Salma for Chrome (1.0.0), the B5 sign-in gate and deploy scripts, and the device-test fixes. The full guide is in [docs/handbook.md](docs/handbook.md).

### Device-test fixes (items 4–6 of the 22 Dec report) and the G1 check

- **Item 4:** messages with nothing in them (reactions, receipts, protocol messages) no longer become «[message received]» rows. Stickers, locations and similar messages are still kept.
- **Item 5:** a group with no name yet (joined after connecting) is looked up once, at most one lookup a minute. The rows already on the screen and on the mind map get its real name.
- **Item 6:** the Windows panel checks the network and the firewall.
  - If the network is "Public", it explains how to make it "Private".
  - With your click and Windows' own "Yes", it adds **one** rule: TCP 80 and 8787, from the home network (LocalSubnet) only, Private/Domain profiles only.
- **`deploy/vps/check.sh`:** G1 quick checks that change nothing.

### B5 doorway, ready for the VPS (WBS 5.2, 5.3, 5.5)

- **`deploy/vps/setup.sh`** sets up Ubuntu 24.04, is safe to run again, and holds no messages:
  - automatic security updates;
  - keys-only SSH with no root login, applied only when the admin's key is present, so it cannot lock anyone out;
  - a firewall open only on 22, 80, 443 and 51820/udp;
  - fail2ban;
  - WireGuard at 10.66.0.1, with no forwarding;
  - Node 22 and the sign-in gate as a locked-down systemd service;
  - Caddy with automatic HTTPS.
- **`deploy/vps/Caddyfile`:**
  - the sign-in pages go to the gate, and everything else must pass `forward_auth` first;
  - traffic then goes through the tunnel to the PC, with the screen key added, and the cookie and `Authorization` headers removed;
  - an offline page «سَلْمَى فِي البَيْتِ لَا تُجِيبُ» shows when the PC is off.
- **`deploy/vps/add-pc.sh`** adds the PC's tunnel key.
- **`deploy/pc/salma-tunnel.ps1`** sets up the Windows side:
  - it makes the PC's key in an admin-only folder;
  - only 10.66.0.1 goes through the tunnel, with keepalive;
  - it installs the tunnel as a Windows service;
  - it adds one firewall rule: 8787 from 10.66.0.1 only.
- **Gate:** for browser pages, `/auth/check` now answers a redirect to `/login`; the extension's feed and scripts still get 401.
- Runbook and the G1 checklist are in `deploy/README.md`. The Caddyfile passes `caddy validate`.
- A local rehearsal with real Caddy, the gate and the screen server passed every check:
  - not signed in → `/login`;
  - the extension key reaches the feed and nothing else;
  - the screen key is added on the way to the PC;
  - with the PC off, the offline page shows (502).

### Salma for Chrome, at work (B6, CR-17)

- **`extension/` (Manifest V3):** an Arabic side panel that shows the open tasks, their cards and the replies Salma prepared at home, read through the B5 doorway with a device key.
  - «ضَعْهُ فِي صُنْدُوقِ الرِّسَالَةِ» puts a reply into WhatsApp Web's box, but only if the open chat matches; otherwise it asks first. It never presses Send.
  - A copy button is the fallback.
- **Permissions:** `sidePanel` and `storage`, plus two hosts: `web.whatsapp.com` and `whatsupsalma.crocobite.com`.
- **Gateway:** extension device keys (`slm_…`, 90 days, at most 5, stored as hashes, revocable). They pass `/auth/check` for `/tv/ext/*` only.
- **Home Salma:**
  - `/tv/ext/tasks`, a read-only feed of open tasks and pending replies, which follows privacy mode.
  - Caddy adds the screen key header after sign-in.
  - When the owner sends a reply himself, the matching draft is closed and his text becomes a training example.
- **Publishing:** a "Chrome extension zip" workflow, a privacy policy (`docs/extension-privacy.md`), and Web Store steps in `extension/README.md`.
- 5 new tests, plus an end-to-end Playwright run of the real extension against mocks.
### A wrong PC clock no longer breaks Salma (CR-16)

- New `clock.ts`. At start, and every 30 minutes, Salma reads the time from WhatsApp, Google and GitHub (the `Date` header of a HEAD request, no personal data). When the PC is off by more than a minute and two servers agree, **she uses the right time** for quiet hours, the end-of-day summary, draft expiry, "today" and the log.
- When the PC clock is fixed while she runs, the correction is dropped within 10 seconds. Offline, she uses the PC clock and tries again every minute.
- The panel shows a card with how far off the PC is, and a button that opens the Windows time settings. Salma never changes the PC clock herself.
- Limit: if the clock is wrong by months or years, secure connections fail and WhatsApp itself cannot connect until the PC clock is set.

### Task clarifier for the head of department's chat (CR-15)

- New `tasks.ts`. One watched chat (`tasks.contacts`) is collected until the sender has been quiet for 10 minutes, then turned into a **task card**: what, why, deliverable, format, deadline, priority, inputs, whom to ask, when it is done.
  - What is missing becomes **one** polite message with at most 5 numbered questions, written in his language.
  - When the card is complete, a short "I understood that … by …" message asks him to confirm.
  - His confirmation closes the task, and you are told.
- **Training first:**
  - For 10 days every message is a draft you edit or approve, and your edits become examples for the next drafts.
  - Automatic sending needs 10 days, at least 10 approved drafts, and «مهام تلقائي».
  - Automatic sending is limited per day, silent in quiet hours, and turned off with «مهام توقف».
- Commands: «المهام» (status), «مهام نموذج» (a one-time polite template proposing how to assign tasks), «مهام تلقائي», «مهام توقف».
- **From the owner's use case (23–24 Dec):**
  - **Team groups:** a group message counts when it comes from someone who assigns tasks and mentions the owner or nobody.
  - **An instant «حاضر … ✅» reply:** proposed when a burst starts, and the questions follow after 3 quiet minutes, not 10.
  - **"ده" / "دول" resolved:** the model sees the 25 earlier messages, and asks which item when more than one fits.
  - **An end-of-day summary to the owner.**
  - **Training per person:** Salma asks once about each new sender («مهام من N», «مهام تجاهل N», «مهام لقب N: …»).
- User stories: `docs/pm/cr-15-user-stories.md`. They contain patterns only, never the real chats.
- Guide: `docs/tasks.md`. Tests use an invented example only.

### The screen's archive and a refilled inbox (CR-14)

- **The inbox refills after a restart.** When the screen starts, it fills «الرَّسَائِلُ الوَارِدَةُ» and the groups list from the archive: the last 7 days, up to 100 each. A message you have answered is marked as answered, and today's counts come back with them. Older rows show the day name, for example «الاثْنَيْنِ 15:41». Status posts and the `[message received]` stand-in are left out.
- **New «🔒 الأَرْشِيفُ» tab.** It lists the chats of the last 7 days, newest first, and lets you read one chat and search Arabic or English text across all of them. It is read-only.
- **PIN locks:**
  - The tab opens only with an **archive PIN**, which is a different number from the TV-link PIN. You then type it **again for every conversation**.
  - The archive locks itself after 2 minutes without a touch, and also when you leave the tab or privacy mode is switched on.
  - 5 wrong PINs lock it for 15 minutes.
- **Privacy on the screen:** chat IDs never reach the screen, which asks for "chat 3" instead, and phone numbers are masked. Neither the PIN nor any message text is written to the log.
- **Where to find the archive PIN:** on the Windows panel under the screen section. It stays hidden until you press «اعْرِضْهُ ٣٠ ثَانِيَةً», which shows it for 30 seconds.
- **Face ID** will replace the first PIN when the screen is reached through `whatsupsalma.crocobite.com` (B5). Browsers do not allow it on a plain `http://192.168.x.x` address.

### Easy update, phone QR, phone controls (CR-10, CR-11, CR-12)

- **Update from the panel (CR-10):** the panel shows the installed version and commit (from `build.json`, written by the build) and, when the `windows-preview` release holds a different build, an **Update available** card. Two clicks download the installer from this repository's release only (GitHub hosts, https), check its SHA-256 against the release's `latest.json`, and run it with a progress window (`/SILENT`, never hidden). The panel then stops the assistant and exits; the installer closes anything still holding its files (`CloseApplicationsFilter` now includes `.node` addons) and starts the new version. A development copy (no `build.json`) is never updated. The workflow now publishes `latest.json` and a `.sha256` beside the installer, still only when run with **publish**.
- **QR for the phone (CR-11):** the panel's screen section shows a QR code of the screen link, made on the PC with the `qrcode` package and served on 127.0.0.1 only, plus a **Copy link** button. The short address and PIN stay for TVs.
- **Phone controls (CR-12):** a full-width «اِضْغَطْ هُنَا لِتَشْغِيلِ الصَّوْتِ» button (64 px) that plays a short test chime on the first tap, which also unlocks sound on iOS Safari; an always-visible sound on/off switch that shows its state and is remembered on the device; and a red **connection lost** bar with a **Try again** button.
- **Phone layout in both orientations:** a phone held sideways now gets a two-column flowing layout instead of the shrunken TV board, and the "turn the phone sideways" hint is gone. TVs, computers and tablets keep the 1920×1080 board.

### Groups, status posts, scrolling, a mind map and a phone layout (CR-09)

- **Fixed: new group messages were not saved.** In assistant mode, messages from groups that are not configured are now archived and shown on the TV, for reading only: no agent, digest, urgent alert, model call or typing indicator. Configured groups keep their own rules, and other modes still drop unknown groups.
- **Fixed: WhatsApp status posts were treated as direct messages** (urgent alerts, digest, brain). They now show in their own TV section and are not stored. Broadcast lists and channels are ignored.
- **Fixed: messages the owner sends from his phone were not saved.** The archive now keeps both sides. The self-chat stays out.
- TV screen: sections for now, groups, status and a **mind map** of today; every list scrolls and keeps its place when new messages arrive. Remote or keyboard: left/right changes section, up/down scrolls.
- The same screen now fits a phone held upright (checked at iPhone 11 size): one column, normal text sizes, sections at the top. Turned sideways it shows the TV view. The PIN pad fits too.
- Group names are read once per connection, so the archive shows names sooner. Status posts are left out of the brain's related messages.
### B5 sign-in gate for whatsupsalma.crocobite.com (CR-13, WBS 5.4)

- New `gateway/` package, which runs on the VPS behind Caddy and stores no messages:
  - **Face ID passkey** sign-in (WebAuthn via `@simplewebauthn/server` 14.1.0, MIT, user verification required).
  - A fallback that needs the **password and** a one-time **recovery code**.
  - scrypt password hashes; 5 failures per 15 minutes lock sign-in; 12-hour `__Host-` sessions.
  - A one-time setup link (`npm run init`, valid 30 minutes); a `forward_auth` check for Caddy; a sign-in log.
- Arabic pages with no inline script, written in ES5 for older iPhones.
- 14 tests, including a software passkey for the full flow.
- The Windows installer leaves `gateway/` out.

### Message archive and wider brain context (CR-04, CR-05)

- **Security:** the TV/phone screen answers only home-network addresses (private, link-local, loopback), so a laptop on public Wi-Fi never shows it or its PIN page. The control panel refuses requests that browsers mark cross-site, so another web page cannot read the archive. CodeQL code scanning and Dependabot are configured; SECURITY.md lists where data goes.
- **The screen on a phone (CR-08):** the TV page works on a phone too and keeps the screen on after one tap (muted looping clip, plus Wake Lock where offered); a hint asks to turn the phone sideways.
- **Salma speaks on the TV (CR-07):** every new direct message is said in Salma's voice (name and text; name only in privacy mode; groups never). `tv.speak`: `all` (default), `urgent`, `off`. Press OK once on the remote to allow sound.
- **Short TV address (CR-06):** open `http://<computer-ip>` on the TV and type a six-digit PIN once with the remote; a cookie remembers the TV. Port 80 is used when free (8787 otherwise). Five wrong PINs in ten minutes lock the PIN.
- Windows control panel: a read-only **message archive** at `/archive`: all chats and groups with their names, Arabic-aware search (tashkeel, hamza and the article ignored), paging, and export of a chat as an HTML file. Local to the PC.
- Group and chat names are now stored (`chat_names`) from WhatsApp's chat and group events.
- Brain: `brain.historyScope: "all"` adds up to 8 related messages from other chats as private context; the prompt forbids quoting them. The Windows installer turns it on once.

### Personal assistant: TV, voice replies, secretary

- **TV screen** (`config.tv.port`): a read-only Dark Golden Night page for Samsung (Tizen) and Android TVs on the home network — incoming messages by importance, the draft waiting for approval, today's counts, recent replies, a one-minute urgent takeover. Secret-key link, GET only, strict CSP, phone numbers shortened, «خصوصية» hides message text. ES5 page for old TV browsers; `&big=1` for small screens.
- **Voice replies**: «صوت CODE» sends the approved text as a WhatsApp voice note read by Salma; «كلاهما CODE» sends text and voice from one approval. If the voice cannot be made, nothing is sent.
- **Secretary**: reply mode (text / voice / both / ask) per person and per WhatsApp list (labels synced by Baileys). The first prompt for a person asks once («… دائما CODE»), then 👍 uses the saved mode. Commands «قائمة …: …», «القوائم», «طريقة الرد …: …».
- **Salma's pronunciation**: the word of Majesty is written one consistent way for the voice (`voiceJalala`, Mushaf spelling by default); Mushaf (Uthmani) text is converted to standard script for the voice only; `config.voice` sets provider, voice, rate, pitch and filter.
- Docs: `tv.md`, `voice-salma.md`, `siri-carplay.md`; README section "Personal assistant mode".
- **Windows installer** (`windows/`, `.github/workflows/windows-installer.yml`): `Salma-Assistant-Setup.exe` with Node and ffmpeg included, and a local control panel (`node windows/app.mjs`) for the number, pairing code, QR and TV link. See `docs/windows.md`.
- Pairing code: one code per connection. It was re-requested on every QR refresh (~20 s), which voided the code the owner was typing, so WhatsApp rejected it.
- Windows: `daemon.mjs` and `bootstrap.mjs` start the server through tsx's CLI with the running Node binary; spawning `node_modules/.bin/tsx` failed on Windows.
- Project site (`docs/index.html`, English / Arabic) and project management files in `docs/pm/`: charter and scope baseline, plan, status with real-device acceptance tests, research notes.

## [1.23.0] — 2026-11-18

### Why this release matters

Adding someone to the DM allowlist was terminal-only: the owner had to reach a console to let a new person talk to the agent, even for a one-off ("let Diego message you this week"). This release adds **owner-approved, time-limited contact requests**, opt-in and off by default. The owner tells the agent "enable Diego, +56 9 …"; the agent can only *request* it, the plugin — never the agent — asks the owner on WhatsApp, and a 👍 from the owner's own phone grants Diego DM access that expires by itself. The LLM stays out of the trust path exactly like the permission relay and the owner-DM `!access` commands.

It also closes a silent message loss: a voice note or attachment whose download broke mid-transfer vanished without reaching the agent or the local store. Downloads are now retried, and a message whose media still can't be fetched is delivered anyway with a marker the agent can act on. Replies now tell the agent which message they quote, and an incoming call is attributed to the caller rather than to the device they called from.

### Fixes

- Inbound media: a voice note (or any attachment) whose download broke mid-transfer was lost without a trace — never stored in `messages.db`, never delivered to the agent, with only `uncaught exception: TypeError: terminated` in `logs/system.log`. The media stream handed out by Baileys does not propagate a socket close on the HTTP body, so the error escaped as an uncaught exception while the download never finished and the inbound handler never returned. Downloads now go through the plugin's own fetch-and-decrypt path (`media-download.ts`), where every failure is a catchable rejection: up to 3 attempts with short backoff, a 30-second stall timeout, an integrity check (`fileEncSha256` / MAC) so a truncated body is retried instead of saved, and a re-upload request when the media expired (HTTP 404/410).
- Inbound media: when the download still fails, the message is stored and delivered anyway, marked `download failed; use download_attachment to retry` in the text and `attachment_download_failed="true"` in meta.
- Inbound: a message that throws while being processed can no longer stop the other messages of the same batch, and uncaught exceptions are logged with their stack.
- Calls: an incoming call offer names the calling device (`12345678901234:33@lid`), and that device JID was passed on as the notification's `chat_id` and `user_id`. It matched neither `allowFrom` nor `ownerJids`, so an allowlisted caller looked like a stranger and the agent's `reply` to that chat was refused. The notification, the inbound context and the request envelope now use the caller's user JID; `call_from` keeps the JID as reported, which is what `reject_call` needs.

### Changes

- **New MCP tool `request_contact_access`** `{ phone, label, reason, days? }`. Files an in-memory pending request (valid 24 h) and sends each owner DM a plugin-authored prompt (`🔐 Access request` / `🔐 Solicitud de acceso`, en/es). Returns `{ status: "pending", request_id, expires_at }`, or a clear status instead (`disabled`, `already_allowed`, `is_owner`, `is_self`, `rate_limited`, `no_owner`, `self_chat_owner`, `dm_disabled`, …). Strict E.164 input (8–15 digits; JIDs and group ids rejected), `days` clamped to the owner's `maxDays` (default 14, hard cap 30), at most 3 pending and 10 per rolling 24 h. The agent's `label` and `reason` are sanitized (control, bidi and zero-width characters, newlines, WhatsApp formatting; ≤ 40 / ≤ 200 chars; labels can't carry phone numbers) and the prompt always shows the plugin-normalized number.
- **Owner approval on WhatsApp.** 👍/✅ approves and 👎/❌ denies — only as a reaction to the plugin's own prompt — or reply `approve <id>` / `deny <id>` (also `aprobar` / `rechazar`). Counted only for a sender in the **live** `ownerJids`, in a 1:1 DM, never `fromMe`, never the bot's own account (either JID form), and never while the bot identity is still unknown; setups whose owner list includes the bot's own account (self-chat) are refused outright. First decision wins; ownership and the feature switch are re-checked against a fresh `access.json` right before the write. Decisions are consumed, never forwarded to the agent; a late reaction on an already-decided prompt gets an explicit "already resolved" reply (with a revoke hint) instead of silently doing nothing.
- **Grants.** On approval the person's JIDs — `<phone>@s.whatsapp.net` plus the `@lid` form resolved through Baileys' LID mapping — are added to `allowFrom` and recorded in the new `access.json` `temporaryAllow` list, the owner gets `✅ Habilitado *+56 9 1234 5678* («Diego») hasta 21-nov 11:05.`, and the agent gets a `source: "system"` channel notification (`kind: "contact_request"`, `request_id`, `phone`, `outcome`, `expires_at`). If the `@lid` form wasn't resolvable, the first message from it is bound to the grant via the server-asserted `remoteJidAlt`.
- **Expiry.** Admit decisions (inbound gate and outbound sends) ignore expired grants immediately; a sweep at startup, on connect and every minute removes them from `access.json` — only grant-created JIDs, never owners or permanent entries — and notifies the agent (`grant_expired`). Pending requests expire after 24 h (`expired`).
- **New MCP tool `revoke_contact_access`** `{ phone }` — narrowing only: removes temporary grants and cancels a pending request for that number.
- **Owner switch, no console needed.** `/whatsapp:access contact-requests on|off|status|list|revoke <phone|all> [en|es]` in the terminal, or `!access contact-requests …` from the owner's 1:1 DM — handled natively, consumed, owner-only by JID. Deliberately **not** behind the `dm-mutations` two-factor (documented trade-off in SECURITY.md); every other `!access` subcommand keeps its existing gate and behavior.
- `react`, `edit_message` and `delete_message` refuse plugin-authored contact prompts, so the agent can't rewrite the number the owner is approving.
- `access.json` schema (additive, optional): `contactRequests { enabled, locale?, defaultDays?, maxDays? }` and `temporaryAllow[]`. The access skill now preserves both keys, promotes a temporarily granted JID to permanent on `allow` / `pair`, and removes it on `revoke`.
- Inbound: replies now say which message they answer. The notification content starts with a line such as `[Replying to: "Lunch at 1?"]` (`[Replying to your message: "…"]` for the agent's own messages) and meta carries `quoted_message_id`, `quoted_from` (the quoted author's user JID, empty for the agent's own message) and `quoted_text` (one line, up to 300 characters; media as `[image]`, `[video]`, `[voice note]`, `[audio]`, `[document: <name>]` or `[sticker]` plus the caption). Covers text replies and replies sent as image, video, audio, document or sticker. A quote without text of its own is looked up in `messages.db`, so a transcribed voice note is quoted by its transcript. The stored message text is unchanged; the quote comes from the sender's client and is context, not proof of authorship.
- `download_attachment`: new `message_id` argument that downloads the media of a stored message again (scoped to the chats the caller can read) and saves it to the inbox; voice notes are transcribed when transcription is enabled. `attachment_path` keeps working as before.

## [1.22.0] — 2026-11-15

### Why this release matters

Quoted replies were broken: every `reply` with `reply_to` failed, because the quoted message handed to Baileys was a key-only stub with no message body. This release fixes quoting, lets the agent actually tag people in a reply, and removes two silent failure modes: shared contact cards that reached the agent without the phone number, and a message store that failed to open but looked exactly like an empty one.

### Fixes

- Reply/quote: `reply_to` no longer crashes. The quoted message is rebuilt from the cached raw message, scoped to the reply's own chat (text, or caption plus mimetype for media). (#9, by willwwh)
- Message store: when `messages.db` cannot be opened, the startup log now states the reason instead of letting `search_messages`, `export_chat` and `fetch_history` silently return nothing. (#11)

### Changes

- Reply: new `mentions` argument (user JIDs, `@s.whatsapp.net` or `@lid`), so an `@<number>` in the text notifies the person. Applies to text messages and to image/document captions. (#9)
- Groups: per-group `imagesOnly` filter in `access.json` — only messages that carry an image are delivered for that group, including ephemeral and view-once wrappers. (#9)
- Inbound: shared contact cards (vCard) now surface their phone numbers in `meta.contact_phones`, preferring WhatsApp's `waid` parameter. The card is untrusted content: only digits and a sanitized, length-capped display name reach the agent. (#10)

## [1.21.1] — 2026-07-29

### Why this release matters

Every install eventually stopped connecting, and nothing the user could do fixed it. WhatsApp rejects logins from client builds it has deprecated server-side, and the plugin announced a build number frozen at whatever shipped the day it was installed. Once WhatsApp retired that build, the socket was closed with status 405 on every attempt — before any QR or pairing code was ever issued. The failure looked exactly like a broken session, so the natural response was to reset credentials and re-scan, which could not help: clearing `auth/` produced the same 405, and the QR never appeared because a QR is issued by WhatsApp after the socket opens, not generated locally. Working installs rotted on their own with no local change, and the reconnect loop retried indefinitely against a build WhatsApp would never accept again.

### Fixes

- Connection/client version: the live WhatsApp Web client version is now resolved when the connection is established instead of relying on the build number frozen at install time, so an install no longer stops connecting once WhatsApp deprecates that build. If the lookup fails (offline, upstream unreachable) the bundled default is used, so a version check can never become a new reason not to connect. The resolved version is recorded in `logs/system.log`, so a `405` caused by a stale client is distinguishable from a credentials or network problem.

## [1.21.0] — 2026-06-09

### Why this release matters

Until now, losing the single-instance lock was a dead end: the second session announced `idle_other_instance` once and then sat idle forever, even after the holding session exited — the natural habit of opening a new Claude Code session before closing the old one permanently muted WhatsApp until a full relaunch (the takeover was explicitly deferred in 1.20.1). This release closes that gap: the waiting session now polls the lock and takes over by itself, a logged-out holder hands the lock over instead of blocking it, and the one remaining invisible failure mode — two clients fighting over the same credentials (status 440) — now announces itself instead of flapping silently in the log. Design and edge cases reviewed adversarially (gpt-5.5) before implementation.

### Changes

- Connection/lock: a session that finds the lock held no longer idles forever — it polls every 10 seconds and takes over automatically as soon as the holder exits or its lock goes stale, so closing the duplicate session is all the user needs to do (no relaunch). The contention notice is announced once per episode and the takeover ends with the normal "WhatsApp connected" message, so the handover is visible end to end.
- Connection/lock: a holder that gets logged out from the phone now releases the lock immediately — a logged-out instance can never serve inbound again, so it stops blocking any session waiting to take over.
- Connection/440: when another client using the same credentials takes the socket (status 440 — connection replaced), the losing side now posts a channel notification naming the cause and the fix (close one of the two clients sharing creds) — when first detected and then at most once every 6 hours while the fight persists. Reconnect backoff behavior is unchanged; `status.json` additionally exposes `lastDisconnectCode` while reconnecting so doctors and companions can tell a creds fight from network flapping.
- Connection/lock: a holder that gets logged out wipes its dead auth state BEFORE handing over the lock, so the session taking over can never read credentials mid-deletion; the taker then surfaces the normal QR/pairing flow.
- Status contract: additive only — `takeoverPollMs` on `idle_other_instance`, `lastDisconnectCode` on `reconnecting`, and a new `connect_error` status (the WhatsApp side could not start after acquiring the lock, e.g. corrupt auth state — the lock is handed back and the session retries every 10 s, so a crashed holder can never wedge the channel). The `idle_other_instance` remediation text now describes the automatic takeover, so companion UIs (e.g. ClawCode's channel doctor) pick up the new guidance with no code change.

### Fixes

- Server resilience: `writeStatus` is now best-effort (a full disk or permission error can no longer crash the server from the status path), the first connection attempt no longer exits the whole MCP server on failure, and reconnect/takeover timers swallow their own rejections — the server stays up for tool calls in every failure mode, matching the never-crash contract.
- Takeover chain robustness: the retry chain survives transient filesystem errors (a one-off `EACCES`/`ENOSPC` during a poll no longer reverts the session to idle-forever), at most one retry timer ever exists and it is cancelled on acquire and on shutdown (no stray tick can open a second socket or grab the lock during the exit grace), and connection attempts are single-flight so overlapping timers can never double-connect with the same credentials.

## [1.20.2] — 2026-06-01

### Why this release matters

Fixes a total inbound outage introduced in 1.20.0: the agent never sees incoming WhatsApp messages. The host (Claude Code) validates a channel notification's `params.meta` as `Record<string,string>` — every value must be a string. The 1.20.0 identity refactor began emitting `is_group` and `is_owner` as **booleans** (and `display_name_unverified` as **null** when there's no push name). The host rejects the whole notification with a `ZodError` and silently drops it, so the message is logged server-side and the "typing…" indicator fires, but nothing ever reaches the agent. This affected every 1.20.0/1.20.1 install. Diagnosed from the host debug log: `meta.is_group / meta.is_owner — expected string, received boolean`.

### Fixes

- channel-meta: `buildChannelMeta` now emits every `meta` value as a string — `is_group`/`is_owner` as `"true"`/`"false"`, `display_name_unverified` as `""` (never null), and a defensive coercer stringifies/drops any non-string value from `extra` (attachment metadata) so no current or future field can re-trip the host's `Record<string,string>` validator. The agent reads these as text attributes (`is_owner="true"`), so semantics are unchanged. Return type narrowed to `Record<string,string>`.

## [1.20.1] — 2026-05-30

### Why this release matters

Makes a "stops responding after an update" failure diagnosable instead of silent. WhatsApp Web allows only one connected device per credentials, so the plugin holds a single-instance lock — but when a second server instance loses that lock (commonly after an in-session `/plugin update` + `/reload-plugins`, or when an older/background/service session is still alive), the locked-out session went `idle_other_instance` and stayed mute: the user saw the "typing…" indicator (the server auto-sends it on every inbound) but never got a reply, with no diagnostic. This release surfaces that state loudly and corrects the update guidance that triggered it.

### Fixes

- **`/whatsapp:configure` now has an `idle_other_instance` branch.** Previously the status flow had no case for it, so a locked-out session looked "weird" to the agent and produced silence. It now tells the user inbound is NOT active, names the PID holding the lock, and gives the fix (get down to one session, then fully relaunch — a `/reload-plugins` does not take over the lock). Explicitly says NOT to run `/whatsapp:configure reset` (this is a lock-ownership problem, not a link problem).
- **Enriched `idle_other_instance` status.json.** In addition to `holder`, the server now writes `inboundActive: false`, `thisPid`, `lockPath`, `holderStartedAt`, and a `remediation` string, so companion tooling (e.g. ClawCode `/agent:channels`) and the configure skill can surface an actionable message instead of a bare status.
- **Update flow corrected.** `docs/operations.md` now recommends a full relaunch over `/reload-plugins` for updates (and to stop any background/service/scheduled session first), and `docs/troubleshooting.md` adds a "You see 'typing…' but get no reply" entry mapping the symptom to the multi-instance cause and the single-instance fix.

### Changes

- **Lock file format is now PID-first JSON** (`<pid>\n{"pid","startedAt"}`) via `formatLockContent` / `parseLockFile`. Deliberately back-compatible: older readers (≤1.20.0) that do `parseInt(readFileSync().trim())` still read the correct owner PID from the first line and never mistake a newer lock for a corrupt one — important during the update window when an old and new server may briefly coexist. New readers additionally recover `startedAt` (surfaced as `holderStartedAt` on contention). No behavior change to lock acquisition/contention/reclaim semantics.

### Compatibility

- No MCP tool-signature changes. `status.json` fields are additive. The lock format is forward- and backward-readable across 1.19.x / 1.20.0 / 1.20.1. The deferred "prefer the interactive session when contended" behavior is intentionally NOT included — this release only makes the state observable and the format ready.

## [1.20.0] — 2026-05-30

### Why this release matters

Closes a display-name impersonation vector. WhatsApp push/display names are user-controlled — anyone can set their name to the owner's. Previously the inbound `notifications/claude/channel` meta led with the spoofable `user: pushName` and carried no authoritative owner signal, so an agent could mistake a non-owner (e.g. a group participant who renamed themselves to the owner's name) for the owner and even record that false identity in memory. This release makes inbound identity authoritative and JID-based, de-labels the display name everywhere the agent reads it, closes two same-class governance holes, and adds an opt-in (default-off) way for the verified owner to manage groups from a 1:1 DM — handled natively by the plugin so it never depends on agent reasoning. Pairs with ClawCode 1.7.2.

### Changes

- **Inbound identity is now authoritative and JID-based.** Every `notifications/claude/channel` meta carries `is_owner` (exact JID match against `access.json` `ownerJids`), `is_group`, `user_id` (authoritative JID), `display_name_unverified` (the push name, explicitly marked unverified), and `source` (`user`/`system`). Built by a single `buildChannelMeta` helper so no emitter can drift; `extra` fields can never override the authoritative identity keys. The legacy `user` field is retained for back-compat.
- **Owner-DM access commands (opt-in, default OFF).** The verified owner can run `!access add-group <jid@g.us>` (mention-only), `!access remove-group <jid@g.us>`, and `!access list` from a 1:1 DM. The plugin parses and applies these natively — the agent/LLM is never in the trust path — after verifying the sender's JID against `ownerJids` in-process. Requires BOTH an out-of-band env var `WHATSAPP_ALLOW_OWNER_DM_MUTATIONS=1` AND the new `access.json` flag `allowOwnerDmMutations` (set via `/whatsapp:access dm-mutations on`). Widening/policy/ownership commands stay terminal-only. The `!access` namespace is reserved: such a DM is always consumed, never forwarded to the agent or indexed.

### Fixes

- Display/push names are de-labeled wherever the agent reads them back: search / list / analytics / message-context tool output and the markdown export now show the authoritative JID with the name marked "unverified" and sanitized against newline/quote/backtick injection. The conversation log and the unknown-group syslog likewise lead with the JID.
- `create_group` / `join_group` no longer auto-register a new group in OPEN mode — they register MENTION-ONLY, so a freshly created/joined group can't be triggered by any participant without an explicit terminal `--no-mention`.
- Tool-permission prompts (e.g. "Claude wants to run Bash") are relayed to, and approvable by, the OWNER only — not any allowlisted DM contact — checked against the live owner list at approval time.
- The agent-facing MCP instructions now state that identity is by JID/`is_owner`, that the display name is spoofable, and that identity equivalences must never be recorded in memory from a chat name.

### Compatibility

- Additive notification fields; existing consumers reading `meta.user` / `meta.user_id` keep working. The new `access.json` field `allowOwnerDmMutations` defaults to false (feature dormant). No MCP tool-signature changes. Owner-DM commands stay off unless BOTH enable factors are set.

## [1.19.1] — 2026-05-18

### Why this release matters

Routes WhatsApp's pairing and configuration file writes through a hardened Bash heredoc pattern instead of MCP `Write`. ClawCode 1.6.0+ refuses file-tool writes to `access.json`, `config.json`, `approved/<senderId>.json`, and `recent-groups.json` when the channel state-dir resolves to the global fallback `~/.claude/channels/whatsapp/` (the entire `~/.claude/` tree is on its protected-paths list). Before this release, those writes silently failed with `exec-gate: write to protected path refused (channel-access-json)` or `(claude-home)` — `/whatsapp:access pair <code>` and `/whatsapp:configure audio` both surfaced as "doesn't work" with no diagnostic. Now the skill instructions tell the agent to write via Bash, which is not subject to the file-tool classifier. Independent fix — no schema changes, no cross-plugin coordination needed. Pairs with ClawCode 1.7.1, which routes its own side identically.

### Fixes

- Skills/access: all "Save `access.json`" instructions (and the `approved/<senderId>.json` save in the `pair` flow, plus the `recent-groups.json` rewrite in `add-group`) route through a hardened heredoc pattern: `rm -f tmp.$$ && umask 077 && cat > tmp.$$ << "JSON_EOF" && JSON.parse validate && chmod 600 && atomic mv || cleanup`. Tightening over plain heredoc: pre-clears any stale tmp file (defends against symlink-plant on shared systems); per-invocation `$$` PID-suffix in the tmp name; `umask 077` so the freshly-created tmp starts at `0o600` instead of leaking through an ambient umask window; explicit `chmod 600` belt-and-suspenders; `JSON.parse` rejection BEFORE atomic `mv` so a truncated write can never clobber the existing file. After every save, the skill re-Reads `access.json` to confirm the mutation landed — surfaces the rare clobber-by-concurrent-server-write race to the user instead of silently pretending it succeeded.
- Skills/configure: same hardened heredoc pattern for every "write it back" instruction (`audio language`, `audio model`, `audio quality`, `audio provider`, `audio off`, `chunk-mode`, `reply-to`, `ack`, `document`, `pair`, `pair off`).
- Skills/access + skills/configure: `Write` removed from `allowed-tools` front-matter. Even with the explicit "NOT Write" sections in the skill body, leaving `Write` authorized was a footgun if the agent ever forgot the rule.
- Docs/search-export: minor wording cleanup ("Important: don't assume the limits are the same across tools").

### Compatibility

- No schema changes, no MCP tool signature changes, no inbound notification payload changes. Existing `access.json` / `config.json` formats unchanged; the only thing different is the agent's path for writing them.
- Standalone claude-whatsapp users (no ClawCode installed) — file-tool writes still work as before because there's no protected-paths defense to refuse them. The hardened heredoc pattern is a no-op safety improvement (atomicity + perms + JSON validation) in that case.

## [1.19.0] — 2026-05-13

### Why this release matters

Two improvements that make `historyScope` enforcement reliable under concurrent inbound traffic:

1. **Cross-plugin contract**: claude-whatsapp now publishes a short-lived request envelope token for every inbound dispatch. Peer plugins (e.g. ClawCode 1.5.0+) that index channel content can use it to bind their MCP calls to the specific inbound that triggered the agent's turn — turning their indexed-channel search/recall surfaces from "unscoped global memory" into "scoped to the chat that asked for it." Without a peer plugin reading the token, the writer is a no-op fail-silent audit artifact.

2. **Internal race fix**: claude-whatsapp's own 9 scoped MCP read tools previously consulted a process-global "most recent inbound" context. Under concurrent inbounds from chats A and B, a tool call dispatched for A could read scope from B's overwrite. The same envelope token now binds these internal calls to the inbound that triggered them. Agents that don't forward the token retain pre-1.19 behavior exactly — the fix is purely additive.

Recommend updating ClawCode in parallel to 1.5.0+ to receive cross-plugin per-chat semantics; both repos must release together for the full guarantee.

### Added

- Envelope: new `envelope.ts` module emits 32-byte base64url (43-char) tokens to `<channel-dir>/.request-envelopes/<token>.json` (mode `0o600`, dir `0o700`) on every inbound dispatch. Atomic `O_EXCL` temp+rename write, rotation cap 500 (oldest by mtime pruned), 60s TTL cleanup with 5s clock-skew tolerance on every write. Pure `parseRequestEnvelope` validator + hardened `loadRequestEnvelope` reader for the internal binding path. Token is embedded in the inbound's notification meta as `meta.requestEnvelopeToken`.
- Internal binding: 9 scoped MCP tools (`search_messages`, `fetch_history`, `list_chats`, `list_group_senders`, `get_message_context`, `search_contact`, `export_chat`, `get_chat_analytics`, `forward_message`) accept an optional `requestEnvelopeToken: string` arg. When forwarded from the inbound's `meta.requestEnvelopeToken`, scope decisions bind to the inbound's chat/sender from the on-disk envelope. When omitted, behavior is unchanged.
- Lib: new `scope-context.ts` with `resolveContextForCall` and `extractEnvelopeToken`. Present-but-malformed tokens (empty string, non-string, wrong charset/length) throw a clear history-scope error instead of silently falling back to the global — closing the race the contract is designed to close.
- Docs: new `docs/scope-envelope-contract.md` (mirrored byte-exact with the peer plugin) documents the wire-level constants, payload schema, validation rules, threat model, and the same-uid filesystem forge architectural out-of-scope. `docs/access.md` adds a peer-plugin contracts section pointing at it plus an "Agent guidance — forwarding `requestEnvelopeToken` to scoped tools" subsection listing the 9 affected tools, the forward/omit rules, and the explicit "never pass an empty string or guessed token" guarantee.

### Changes

- `setInboundContext(chatId, senderId)` now returns `string | null` — the envelope token written for this inbound, or `null` if the write failed. All 3 inbound notification dispatch sites capture the return and embed it in the notification meta.
- `assertReadable(chatId, envelopeToken?)` and `currentScopedAllowedChats(access, envelopeToken?)` extended with optional envelope token. Token-present-invalid throws. Token-absent falls back to the global context (existing behavior).

### Fixes

- Scope: `resolveScope` no longer spreads `historyScope` when the value is a string outside `'own' | 'all'`. A non-standard value (e.g. `"members"`) previously exploded into char-codes via `...scope`; the new guard falls back to `'own'` (safe default).
- Envelope: `crypto.randomBytes` wrapped in try/catch so transient RNG sourcing failures honor the writer's "never throws" invariant.
- Envelope: `ensureDir` validates the existing envelope dir is a real directory (rejects symlinks) — defense against a same-uid attacker planting a redirect symlink before the first write.

### Compatibility

- Standalone claude-whatsapp users (no ClawCode installed) gain the internal race fix automatically — the envelope writer runs but the on-disk files are only consumed by the same plugin's own tools when the agent forwards the token. Agents that don't forward see pre-1.19 behavior.
- Existing access.json schema, MCP tool signatures, and inbound notification payload shapes are unchanged except for the additive `meta.requestEnvelopeToken` field and the additive optional `requestEnvelopeToken` MCP tool arg.

## [1.18.0] — 2026-04-24

### Added

- Chat-scope governance. New `access.json` fields: `ownerJids: string[]` identifies the cross-chat owner(s); `groups[*].historyScope` and `dms[*].historyScope` configure per-chat read access (`"own"` | `"all"` | `string[]` of extra chat JIDs). New subcommands: `/whatsapp:access show-owner`, `set-owner <jid>`, `show-scope <chat>`, `set-scope <chat> <scope>`. `set-scope` validates every CSV JID against the allowlist so typos can't create phantom state.
- Nine history-reading and exfil tools now enforce server-side scope: `search_messages`, `fetch_history`, `export_chat`, `list_group_senders`, `get_message_context`, `get_chat_analytics`, `list_chats`, `search_contact`, and `forward_message`. The server tags each inbound with its originating chat and rejects out-of-scope calls with `history scope: chat_id <jid> not accessible from this session`.
- `getMessageContext` and `getRawMessage` in `db.ts` accept an optional `allowedChatIds` whitelist. Message IDs are only unique per `(chat_id, id)`, so a naked lookup could otherwise surface a row from a chat outside the caller's scope — `forward_message` and `get_message_context` now pass the scope-filtered chat list.
- `SearchOptions.chat_ids` added to `db.ts` for multi-chat search filtering with short-circuit on empty scope.
- `scope.ts` module with pure `resolveScope` / `scopedAllowedChats` / `assertReadableScope` helpers (owner, non-owner defaults, per-chat overrides, terminal bootstrap, TTL fail-closed).

### Changed

- **Default behavior**: non-owner chats are now sandboxed to their own history. Before this release, any allowlisted chat could read any other allowlisted chat's history. The first `/whatsapp:access pair <code>` after upgrading seeds `ownerJids` with both JID formats (`@lid` and `@s.whatsapp.net`), granting the paired user cross-chat access automatically. Until then the channel is in bootstrap mode (no scope enforced), so upgrading an existing install doesn't silently break the operator's own access.
- Terminal invocations of read tools while an owner is configured and no recent WhatsApp inbound exists now return a `history scope` error (fail-closed). Set `WHATSAPP_OWNER_BYPASS=1` in the environment to restore unrestricted terminal access.
- Test files (`lib.test.ts`, `db.test.ts`, `scope.test.ts`) are no longer published in the repo (now `.gitignore`d as `*.test.ts`). Tests stay dev-local; the `npm test` script was removed from `package.json`. Reduces clone size for end users.

### Security

- Fixed a potential exfiltration path in `forward_message`: the tool previously forwarded any cached message by ID regardless of which chat it came from. It now refuses to forward messages whose source chat is outside the caller's history scope.

## [1.17.2] — 2026-04-24

### Fixed

- `README.md` Highlights: voice transcription line claimed "no API keys" without acknowledging the cloud provider opt-in shipped in v1.13.0. Now reads "local Whisper by default (no API keys, 99+ languages); optional cloud providers (Groq / OpenAI) for higher quality on slower hardware".
- `docs/media-voice.md` "What's NOT supported": removed the "Sending voice notes... isn't exposed" line — `send_voice_note` has been a tool since v1.15.0. Replaced with a positive callout linking to the tool reference, plus minor copy fixes (`send_contact` works for outbound vCards, `send_location` works for outbound static locations).
- `docs/groups.md`: added a new "Group admin from Claude" section listing all 14 group MCP tools (`get_group_metadata`, `add_participants`, `promote_admins`, `create_group`, `join_group`, etc.) introduced across v1.13.0 → v1.16.0. Previously the doc made no mention of them — anyone reading the groups doc would conclude group admin "isn't supported".
- `docs/state-contract.md`: documented the `raw_message TEXT` column added to `messages.db` in v1.16.0, including its purpose (powers `forward_message`), backward-compat behavior (older rows are NULL), the rough storage cost (~1 KB per message), and the privacy implication (caches more proto metadata, all of which already lives in Baileys' session state on the user's machine).
- `docs/tools.md` table of contents: replaced the 10-tool list (which only covered the original tool set through v1.12) with a 12-category index covering all 52 tools. Anyone scanning the doc by TOC now finds every tool.

## [1.17.1] — 2026-04-24

### Added

- Test coverage for the backbone `db.ts` functions: `searchMessages` (5 tests for FTS5 single-term match, chat scope, limit cap, no-match, ts ordering), `getMessages` (4 tests for chat scope, before_ts / after_ts windowing, empty), and `formatExport` (5 tests for markdown / jsonl / csv output, CSV escaping of quotes and commas, empty input, chronological ASC re-sort). 14 new tests; total now 86 across `lib.test.ts` + `db.test.ts`.

## [1.17.0] — 2026-04-23

### Added

- New MCP tool `pin_message` — pins or unpins a specific message in a WhatsApp chat via Baileys' `sendMessage` with a `pin` payload. WhatsApp accepts only three pin durations (`86400` = 24h, `604800` = 7d, `2592000` = 30d); the tool validates. The `fromMe` flag is auto-resolved from the cached WAMessage proto in `messages.db` (defaults to `false` for messages indexed before raw caching). Distinct from `pin_chat` (which pins the entire chat to the top of the chat list). Closes the last benchmark gap.
- Test coverage for `db.ts` — new `db.test.ts` adds 20 unit tests covering `listChats`, `getMessageContext`, `searchContacts`, `getChatAnalytics`, `getRawMessage`, `getChatSenders`. Tests spin up a temp SQLite file, seed known data, assert results, and tear down — pure DB-level, no Baileys / no network. Run via `npm test` alongside the existing `lib.test.ts` (now 72 tests total). Already paid off: the test pass surfaced two real bugs (see Fixed below).
- README tool index — the `Tools` section in `README.md` now lists all 52 tools grouped into 12 categories (Messaging, Message types, Discovery, Chat mgmt, Group admin, Group lifecycle, Contacts, Profile, Calls, Presence, Analytics, Media). Replaces the previous 10-row table that only covered the original tool set.
- Richer `/whatsapp:configure status` output — the skill now surfaces every populated `config.json` field grouped by area (Voice, Inbound, Outbound shaping, Pairing) including newer fields (`outboundDelayMs`, `inboundDebounceMs`, `audioProvider`, `audioModel`, `audioQuality`) that previously weren't reported.

### Fixed

- `getChatSenders(chat_id)` (no `since_ts`) silently returned `[]` because the optional `since_ts` was passed as `undefined` in the named params object, which better-sqlite3 rejects. The function now builds the params object conditionally — `list_group_senders` calls without `since_days` work as documented.
- `closeDb()` did not reset the cached `insertStmt` prepared statement, so re-opening the DB (e.g. in tests, or after a hypothetical reconnect) would silently fail every subsequent `indexMessage` call against a Statement still bound to the closed connection. `closeDb` now nulls `insertStmt` so `initDb` re-prepares it against the new connection.

## [1.16.0] — 2026-04-22

### Added

- Per-chat outbound throttle: a new `outboundDelayMs` field in `config.json` (default `200`, `0` disables) enforces a minimum delay between successive `sock.sendMessage` calls to the same `chat_id`. Anti-ban hygiene — bursts of messages to the same chat can trigger WhatsApp rate limits. Implemented as a wrap around `sock.sendMessage` at boot, so every tool that sends (reply, react, send_*, edit, delete, forward, ...) is automatically rate-limited without per-tool changes. The delay is read live from `config.json` on every call, so tuning takes effect without a server restart. Baileys' presence updates use a different API and are unaffected.
- Incoming call notifications: the plugin now surfaces every inbound WhatsApp call offer as a `notifications/claude/channel` notification with `kind: "call_offer"`, `call_id`, `call_from`, and `is_video` in meta. The agent can decide to react via the new `reject_call` tool, or simply ignore the notification and let the call ring out / be answered on another linked device. Other call lifecycle events (accept, timeout, etc.) are best-effort logged to `logs/system.log` but not surfaced as agent notifications.
- New MCP tool `reject_call` — rejects an incoming WhatsApp call via Baileys' `rejectCall(call_id, call_from)`. Designed to consume the `call_id` and `call_from` fields from the matching `call_offer` channel notification. No access gate — defensive action works regardless of the caller. Logged to `logs/system.log`.
- New MCP tool `forward_message` — forwards an existing message to another chat via Baileys' `sendMessage` with a `forward` payload. Reads the original WAMessage proto from the local SQLite store; the tool is indexed into `messages.db` as an outbound message with `meta.kind = "forward"` and the source message id for traceability. Works reliably for text messages; media forwards may have edge cases due to JSON round-tripping of the cached proto.
- WAMessage caching in `messages.db` — every inbound, outbound, and history-backfilled message now persists its raw Baileys WAMessage proto as JSON in a new `raw_message` column. Powers `forward_message` and unblocks future tools that need the full proto. Migration is idempotent (`ALTER TABLE messages ADD COLUMN raw_message TEXT` is run on initDb if the column is missing). Existing rows have `raw_message=NULL` and cannot be forwarded — only messages indexed from this version onwards.
- Internals: `indexMessage` switched from `INSERT OR REPLACE` to UPSERT semantics with `COALESCE(excluded.raw_message, raw_message)`, so re-indexing a row (e.g. on edit) preserves the cached proto instead of clearing it. New `getRawMessage(id)` helper in `db.ts` returns the parsed proto or null.

## [1.15.0] — 2026-04-21

### Added

- New MCP tool `get_chat_analytics` — aggregates per-chat stats from the local SQLite store: total messages, inbound vs outbound, per-sender top contributors, hourly distribution (UTC), daily distribution (Sun-Sat), first / last message timestamps. Renders the distributions as horizontal bar charts in plain text. Supports optional `since_days` lookback window. Pure SQLite, no WhatsApp roundtrip; access-gated on chat_id.
- New MCP tool `update_profile_name` — updates the bot's WhatsApp display name via Baileys' `updateProfileName`. Server-side change, propagates to all linked devices.
- New MCP tool `update_profile_status` — updates (or clears with empty string) the bot's WhatsApp profile status / About text via Baileys' `updateProfileStatus`.
- New MCP tool `update_profile_picture` — updates the bot's WhatsApp profile picture from a local JPEG / PNG image file via Baileys' `updateProfilePicture`. Uses `sock.user.id` as the self JID. WhatsApp auto-resizes large images server-side.
- New MCP tool `remove_profile_picture` — clears the bot's WhatsApp profile picture via Baileys' `removeProfilePicture` (falls back to WhatsApp's default avatar).
- New MCP tool `update_privacy` — updates one or more of the bot's WhatsApp privacy settings (`last_seen`, `online`, `profile_picture`, `status`, `read_receipts`, `groups_add`) in a single call. Each maps to the corresponding Baileys `update*Privacy` API. Settings apply sequentially; at least one must be provided.
- New MCP tool `send_voice_note` — sends a voice note (push-to-talk) to a WhatsApp chat. Accepts any audio file path and converts it to mono 16kHz OGG Opus via `ffmpeg` (required for WhatsApp's voice note format) before sending. Errors with a clear "install ffmpeg" hint when the binary is missing. Indexed into `messages.db` as an outbound message with `meta.kind = "voice"` and the source path for traceability.
- New MCP tool `send_presence` — manually sends a presence update (`composing` / `recording` / `paused` / `available` / `unavailable`) to a chat via Baileys' `sendPresenceUpdate`. Distinct from the auto-typing-on-inbound the plugin already does — this lets the agent set `recording` before sending a voice note, or manually clear a stuck typing indicator with `paused`.
- New MCP tool `send_location` — sends a static location (latitude / longitude, optional name and address) to a chat via Baileys' `sendMessage` with a location payload. Validates the lat/lng ranges. Indexed into `messages.db` as an outbound message with `meta.kind = "location"`.
- New MCP tool `send_contact` — sends a vCard 3.0 contact card to a chat via Baileys' `sendMessage`. Accepts structured fields (`name`, `phone`, optional `email`); the tool builds the vCard string and the WhatsApp-ID hint (`waid`) so tapping the card on the recipient's phone offers WhatsApp message / call as an option.
- New MCP tool `send_link_preview` — sends a text message with an explicit link-preview card (custom title + optional description and thumbnail) via Baileys' `sendMessage` with `linkPreview`. Useful when you want guaranteed preview metadata, regardless of whether WhatsApp can fetch the URL itself. Title is required (WhatsApp rejects previews without one).
- New MCP tool `pin_chat` — pins or unpins a WhatsApp chat to the top of the chat list via Baileys' `chatModify`. WhatsApp allows max 3 pinned chats; pinning a 4th may fail silently. Chat must be in the access allowlist. Logged to `logs/system.log`.
- New MCP tool `mute_chat` — mutes a WhatsApp chat for N seconds (or unmutes it with `mute_until_seconds: 0`) via Baileys' `chatModify`. Internally converts the relative seconds duration to the absolute future ms-epoch Baileys expects. Mute syncs to all linked devices including the user's phone. Logged to `logs/system.log`.
- New MCP tool `delete_chat` — removes a chat from the user's chat list via Baileys' `chatModify` with `delete: true`. Destructive on the chat-list side but recoverable: the chat reappears if a new message arrives. Requires at least one indexed message in `messages.db`. Access-gated. Logged to `logs/system.log`.
- New MCP tool `clear_chat` — clears all message history from a WhatsApp chat (the chat stays in the list) via Baileys' `chatModify` with `clear: true`. Destructive — messages disappear from the user's WhatsApp clients. The plugin's local SQLite store is unaffected. Requires at least one indexed message. Access-gated. Logged to `logs/system.log`.

## [1.14.0] — 2026-04-21

### Added

- New MCP tool `create_group` — creates a new WhatsApp group via Baileys' `groupCreate` with the bot as super admin. The new group is auto-registered into `access.groups` in open mode so the agent can interact with it immediately, no extra `/whatsapp:access group-add` step required. Accepts a `subject` (required) and an optional initial `participants` array (max 50; empty allowed for a bot-only group). Logged to `logs/system.log`.
- New MCP tool `join_group` — joins a WhatsApp group via an invite code or full `chat.whatsapp.com/<code>` URL, using Baileys' `groupAcceptInvite`. Parses URL form automatically. Same auto-registration into `access.groups` in open mode as `create_group`. Logged to `logs/system.log`.
- New MCP tool `get_invite_code` — returns the current 8-character invite code for a WhatsApp group via Baileys' `groupInviteCode`, plus the full `chat.whatsapp.com/<code>` URL. Bot must be admin. Group must be in `access.groups`.
- New MCP tool `revoke_invite_code` — revokes the current invite code and generates a new one for a WhatsApp group via Baileys' `groupRevokeInvite`. Returns the new code (no need to chain `get_invite_code` after). The old link stops working immediately. Bot must be admin. Group must be in `access.groups`. Logged to `logs/system.log`.
- New helper `autoRegisterGroup(jid)` in `server.ts` — adds a freshly created or joined group to `access.groups` in open mode (`requireMention: false, allowFrom: []`) so the agent can interact with it immediately. Best-effort; failures are logged but never propagated. Used by `create_group` and `join_group`.
- New MCP tool `leave_group` — bot leaves a WhatsApp group via Baileys' `groupLeave`. Destructive (re-entry needs an invite). Auto-removes the group from `access.groups` so the agent can't accidentally try to use the group afterwards. Group must be in `access.groups`. Logged to `logs/system.log`.
- New MCP tool `toggle_group_ephemeral` — sets or clears the disappearing-messages timer for a WhatsApp group via Baileys' `groupToggleEphemeral`. Accepts any non-negative number of seconds (`0` = disable). WhatsApp's standard presets are 86400 (24h), 604800 (7d), 2592000 (30d), 7776000 (90d). Group must be in `access.groups`; bot typically must be admin. Logged to `logs/system.log`.
- New MCP tool `handle_join_request` — manages pending join requests for a WhatsApp group with restricted-add settings. Single tool with three actions: `list` (enumerate pending), `approve`, `reject`. Approve/reject return per-participant status. Group must be in `access.groups`; bot must be admin. Approve/reject calls logged to `logs/system.log`.
- New MCP tool `promote_admins` — promotes one or more group members to admin via Baileys' `groupParticipantsUpdate` with action `promote`. Reuses the participants-array input + per-participant status output of `add_participants` / `remove_participants` (and the shared `formatParticipantStatus` decoder). Group must be in `access.groups`; bot must be admin. Logged to `logs/system.log`.
- New MCP tool `demote_admins` — demotes one or more admins back to regular members via Baileys' `groupParticipantsUpdate` with action `demote`. Same shape as `promote_admins`. WhatsApp blocks demoting the super admin (group creator); the per-participant status surfaces it. Group must be in `access.groups`; bot must be admin. Logged to `logs/system.log`.
- New MCP tool `add_participants` — adds one or more participants to a WhatsApp group via Baileys' `groupParticipantsUpdate` with action `add`. Accepts an array of user JIDs (max 50 per call); returns per-participant status (success / not-found / already-in / permission-denied) so the agent can surface partial failures with the raw WhatsApp status codes. Group must be in `access.groups`; bot must be admin. Logged to `logs/system.log`.
- New MCP tool `remove_participants` — removes one or more participants from a WhatsApp group via Baileys' `groupParticipantsUpdate` with action `remove`. Same input / output shape as `add_participants`; the meaning of WhatsApp status `409` flips to "not in group". Group must be in `access.groups`; bot must be admin. Logged to `logs/system.log`.
- New helper `formatParticipantStatus(status, action)` in `server.ts` — turns the raw WhatsApp HTTP-like status code returned per participant by `groupParticipantsUpdate` into a marker + human-readable label, with action-aware messaging (e.g. `409` is "already in group" for `add` and "not in group" for `remove`). Reused by every group participant mutation tool.
- New MCP tool `update_group_subject` — renames a WhatsApp group via Baileys' `groupUpdateSubject`. Group must be in `access.groups`; bot must be admin (Baileys propagates a clean error if not). Logged to `logs/system.log`.
- New MCP tool `update_group_description` — updates or clears a WhatsApp group description via Baileys' `groupUpdateDescription` (omit `description` or pass empty string to clear). Group must be in `access.groups`; bot must be admin. Logged to `logs/system.log`.
- New MCP tool `update_group_settings` — toggles group-level settings via Baileys' `groupSettingUpdate`. Surfaces WhatsApp's announcement / locked modes as two independent booleans (`admins_only_messages`, `admins_only_info`); pass either or both. Group must be in `access.groups`; bot must be admin. Logged to `logs/system.log`.
- New helper `assertAllowedGroup(jid)` in `server.ts` — stricter sibling of `assertAllowedChat` for group admin operations, validates both the `@g.us` suffix and presence in `access.groups` with a single shared error message. Used by every group admin tool from this batch onwards.
- New MCP tool `archive_chat` — archives or unarchives a WhatsApp chat via Baileys' `chatModify`. Boolean `archive` parameter (true to archive, false to unarchive). Access-gated. Reuses the local SQLite store to look up the chat's last message (Baileys requires it for the chatModify payload). Logged to `logs/system.log`. Useful for inbox hygiene.
- New MCP tool `mark_read` — marks one or more messages in a chat as read (sends blue checks to senders) via Baileys' `readMessages`. Inbound only (`fromMe: false` hardcoded). Access-gated on chat_id. Max 100 IDs per call. Useful after the agent has actioned a batch of inbound messages and wants to clear the unread state.
- New MCP tool `block_contact` — blocks a WhatsApp contact so they can no longer send messages, via Baileys' `updateBlockStatus` with action `block`. User JID only (no groups). No access gate — this is a defensive action that applies even to contacts outside the allowlist (spammers). Every call is logged to `logs/system.log` for auditability. Reversible via `unblock_contact`.
- New MCP tool `unblock_contact` — unblocks a previously-blocked WhatsApp contact via Baileys' `updateBlockStatus` with action `unblock`. User JID only. Logged to `logs/system.log`. Does NOT re-add the contact to the plugin's access allowlist — pair with `/whatsapp:access pair` or `allow` to fully restore a dropped contact.

## [1.13.0] — 2026-04-21

### Added

- New MCP tool `search_contact` — searches indexed contacts across all allowlisted chats by substring of push name or JID. Pure SQLite over `messages.db`, access-filtered. Returns matching senders grouped by JID with their latest push name, chat count, message count, and last-seen timestamp. Closes a common gap: users can now ask *"do I have any Juan?"* or *"who is +549155?"* without knowing the exact JID.
- New MCP tool `get_business_profile` — fetches WhatsApp Business profile fields (description, category, email, website, address, hours) for a user JID via Baileys' `getBusinessProfile`. Returns a clear "no business profile" response for personal accounts rather than erroring. No access gate (public-ish lookup). Chain with `check_number_exists` when only a phone is known.
- New MCP tool `get_group_metadata` — fetches full group metadata via Baileys' `groupMetadata` API (subject, description, creation info, settings, participants with admin flags). Access-checked: only works for groups in the `access.groups` allowlist. Complements `list_group_senders`: this tool lists ALL current participants (live from WhatsApp) with admin status, while `list_group_senders` lists only those who have spoken (from SQLite, with push names).
- New MCP tool `check_number_exists` — verifies whether one or more phone numbers are registered on WhatsApp via Baileys' `onWhatsApp` API. Batched up to 50 per call, with phone normalization (strips `+`, spaces, parentheses, hyphens; enforces 7–15 digits). Returns the canonical JID for active numbers (plus LID when available) and an explicit "not on WhatsApp" line per inactive one. Useful as pre-flight validation before pairing, sending, or answering "is X on WhatsApp?".
- New MCP tool `get_message_context` — returns N messages before + the anchor message + N messages after, all from the same chat, in chronological order. Pure SQLite query, access-checked on the anchor's chat. Lets the agent hand a `search_messages` hit (or any indexed message ID) into this tool to understand the surrounding thread before responding. Default window is 5 before and 5 after, clamped to 50 each.
- New MCP tool `list_chats` — lists recent WhatsApp chats (DMs + groups) with last message preview, timestamp, and message count. Filtered to the access allowlist so the agent never enumerates non-permitted chats. Backed by the existing `messages.db` SQLite store with no additional persistence. Enables discovery queries like *"what chats do I have"* / *"who's been messaging me"* without the user needing to know a specific JID, and lets the agent extract `chat_id`s before calling per-chat tools (`export_chat`, `fetch_history`, `list_group_senders`).
- Voice transcription provider switch: a new `audioProvider` field in `config.json` (`"local"` default, `"groq"`, or `"openai"`) lets users opt into a cloud transcription backend instead of the bundled local Whisper. Cloud providers use the OpenAI-compatible audio endpoint (`whisper-large-v3-turbo` for Groq, `whisper-1` for OpenAI) and read the API key from `GROQ_API_KEY` / `OPENAI_API_KEY` env vars (never stored in `config.json`). Local stays the default and recommendation — picking cloud trades privacy for higher transcription quality and lower latency on slower hardware. Switch via `/whatsapp:configure audio provider [local|groq|openai]`. If a cloud call fails (missing key, network error, rate limit, auth), the plugin lazy-loads local Whisper as a fallback so no transcription is ever lost; each fallback is recorded in `logs/system.log`. `transcriber-status.json` now also exposes a `provider` field so companion plugins can tell which backend is active.

### Fixed

- Privacy: replaced a real-looking example `@lid` JID in `README.md`, `skills/access/SKILL.md` and `docs/access.md` with a clearly-synthetic placeholder (`12345678901234@lid`, matching `lib.test.ts`). The previous value was authentic-format and should not have been committed.
- Hardening: the bot's own JID (LID or PN) can no longer land in `access.json.pending` under any Baileys edge case. `gate()` now short-circuits pairing for the bot's own identity using both `sock.user.id` (PN) and `sock.user.lid` (LID). A startup sanity-purge also strips any legacy owner entries from `pending` and `allowFrom` if found.
- Onboarding: `/whatsapp:configure`'s `connected` branch now uses MUST-level language so the ClawCode invite and voice-transcription tip reliably re-surface when their conditions hold.
- Onboarding: `/whatsapp:configure`'s QR vs pairing-code prompt now explicitly requires invoking `AskUserQuestion` — previously some sessions rendered the options as a numbered chat message instead.
- Onboarding: the "WhatsApp is ready to connect" channel notification is now debounced per link cycle instead of re-firing on every ~20s QR refresh, eliminating the "Waiting." loop.

## [1.12.0] — 2026-04-20

### Added

- Inbound debouncing: rapid plain-text messages from the same sender are now batched into a single agent turn instead of firing one notification per line. A 2-second sliding window (configurable via `inboundDebounceMs` in `config.json`; `0` disables) accumulates text while the user keeps typing, then flushes a single consolidated notification. Attachments, voice notes, reactions, and permission relays still flush immediately (flushing any pending text first, so ordering is preserved). Matches the OpenClaw `messages.inbound.debounceMs` behavior so agents written against either gateway see the same shape.

### Changed

- Onboarding: `/whatsapp:configure` now asks "QR code or pairing code?" on a fresh link cycle when `pairingPhone` isn't already set, so the headless option is discoverable without the user needing to already know the `pair <phone>` subcommand.
- Onboarding: on a `connected` status, `/whatsapp:configure` now re-surfaces the ClawCode companion invite (when ClawCode isn't installed) and the voice-transcription tip — same wording as the first-connect channel notification, which gets collapsed in the UI and was easy to miss.

## [1.11.0] — 2026-04-19

### Added

- Session-start banner: on each Claude Code session start, the plugin now shows a one-line install card with its version and repo link, then stays quiet for the rest of the session. Suppressed when ClawCode is installed on the same machine so the two plugins don't both greet on boot (same cache-directory probe as `isClawCodeInstalled()` in server.ts).

### Changed

- **Breaking (markdown log format):** daily conversation transcripts at `<channel-dir>/logs/conversations/YYYY-MM-DD.md` now use the WhatsApp chat-export format (`[DD-MM-YY, H:MM:SS a.m.] ~Sender: text`) instead of the previous bold/arrow format (`**← Sender** (HH:MM:SS): text`), so the files drop straight into any tool that already parses WhatsApp exports. Inbound senders are prefixed with `~` per the export convention; outbound stays plain. Times are now host-local (the old format accidentally slotted UTC into a field documented as local — this is a fix). The sibling `.jsonl` is unchanged and remains the authoritative structured record, so any tooling reading JSONL is unaffected.

## [1.10.0] — 2026-04-19

### Changes

- Onboarding/companion: when WhatsApp links successfully for the first time in a session, the channel notification now also suggests pairing with the [ClawCode](https://github.com/crisandrews/ClawCode) companion plugin (memory across sessions, scheduled tasks, voice replies, persona) — but only when ClawCode isn't already installed locally, so users who set up via ClawCode → claude-whatsapp don't see the companion offered back to them in a loop.

### Security

- Policies: added `PRIVACY.md` and `SECURITY.md` so users (and Anthropic marketplace reviewers) can see exactly what data the plugin handles, where it lives locally, and how to report a vulnerability — material for marketplace eligibility, not just docs.

## v1.9.0

### Changes

- Group discovery: unknown groups that drop a message are now persisted to `recent-groups.json` and listed inline by `/whatsapp:access` with a copy-paste `add-group` command and the most recent sender's push name, so finding a group's JID stops requiring tailing the system log.
- Group whitelist: new `/whatsapp:access group-allow <group-jid> <member-jid>` and `group-revoke <group-jid> <member-jid>` commands restrict a group to specific people in it (or open it back up), so a busy group can route only one or two members' messages to Claude without writing JSON by hand.
- Member discovery: new `list_group_senders` tool reports the participants who have spoken in a chat — push names, JIDs, message counts, last seen — drawn from the local message store, so picking which member to whitelist becomes a question the user asks Claude in plain English.
- Group access docs: README rewritten around a four-policy matrix (open / mention-only / restricted-mention-only / restricted-open) and states up front that group access is independent of DM access — allowing someone in a group does NOT let them DM the bot, and pairing for DM does NOT auto-allow them in any group.

## v1.8.1

### Changes

- Group discovery: when a message arrives from a group that isn't in the allowlist, the system log now records the group JID once per minute with a copy-pasteable `/whatsapp:access add-group <jid>` command, so finding a new group's JID stops requiring you to grep raw traffic.

## v1.8.0

### Changes

- Delete/messages: new `delete_message` tool revokes a message the bot sent, so Claude can take back a wrong reply instead of patching it with a follow-up correction.
- Polls/groups: new `send_poll` tool delivers a tappable poll with 2-12 options (single-choice or multi-select), so quick group decisions stop needing free-text answers and manual tallying.

## v1.7.0

### Changes

- Search/messages: `search_messages` tool runs full-text search over every message the plugin has seen, optionally scoped to one chat, so Claude can answer "find where Juan sent the address" without re-reading the whole conversation.
- History/backfill: `fetch_history` tool asks WhatsApp to ship older messages for a chat using the oldest known message as the anchor, so questions about yesterday's conversation stop requiring you to paste context.
- Export/chat: `export_chat` tool dumps a chat to `markdown` (default), `jsonl`, or `csv` under the inbox directory, so transcripts can be handed off, summarized, or archived.
- Local store: every inbound and outbound message — including reactions, edits, file captions, and backfilled history — is now indexed locally to `<channel-dir>/messages.db`, so search, history, and export results stay available across restarts.
- Local store: indexed outbound rows carry a `Claude` author label, so exports and search snippets disambiguate who said what.

### Security

- Local store: `messages.db` is created with `0600` perms, so the on-disk message archive stays readable only by your user.

## v1.6.0

### Security

- Auth/perms: the auth directory and credential files are re-tightened to `0700` / `0600` on every server start and after every credential save, so installations that started under a permissive umask converge to user-only access without manual chmod.
- State files: status, config, and PID files are now written with `0600`, so on-disk state stops being world-readable on shared machines.

### Changes

- Group gating/LID: the bot now resolves `@lid` mentions back to its phone identity using the LID-to-phone hint Baileys carries on every group message, so a `requireMention` group no longer silently drops legitimate mentions when the chat is addressed in LID mode.
- Auth/import: `/whatsapp:configure import <source-dir>` migrates an existing WhatsApp session from another local app (OpenClaw, wppconnect, a previous checkout) into the plugin's auth directory, so switching tools no longer forces you to scan a new QR or re-pair the device. The previous session is backed up automatically.
- Permission relay/preview: tool prompts on WhatsApp now highlight the most relevant field instead of dumping raw JSON — Bash shows the command, Edit / Write / MultiEdit show the file with 📄, Read shows the path with 👁, WebFetch surfaces the URL with 🌐, WebSearch the query with 🔍 — so approvals on a phone are scannable in one glance.

## v1.5.0

### Changes

- Pairing/linking: `/whatsapp:configure pair <phone>` generates an 8-character pairing code instead of a QR on the next link cycle, so headless servers and SSH-only sessions can connect a number without a camera or a screen. Disable with `/whatsapp:configure pair off`.
- Edit/messages: new `edit_message` tool lets Claude correct a previously sent message in place. WhatsApp shows an "edited" tag and skips the push notification, so typo fixes stop spamming the chat.
- Replies/chunking: `chunkMode: newline` splits long replies at the nearest paragraph, line, or space break instead of cutting at 4096 characters, so multi-message answers read naturally instead of breaking mid-word.
- Replies/quote-reply: `replyToMode` (`off` / `first` / `all`) controls which chunks of a long reply quote the user's original message, so threaded conversations stay anchored without every chunk repeating the quote.
- Replies/ack: `ackReaction` posts a configured emoji as soon as a message arrives from an allowlisted contact, so the user sees an instant receipt instead of silence while Claude composes the reply.
- Replies/auto-document: long replies above a configurable threshold are sent as a single `.md` or `.txt` attachment instead of many chunked messages, so reviewing a 10-page analysis in WhatsApp becomes opening a file instead of scrolling forever.

## v1.4.0

### Fixes

- Group gating/mention: `requireMention: true` on a group now actually filters messages — the setting was advertised in `/whatsapp:access` but never enforced, so the bot was responding to every message in mention-restricted groups. With this fix it only delivers messages that @-mention the bot or quote one of its prior messages, with a fail-closed fallback if the bot identity hasn't been captured yet.
- Connection/lock: the single-instance lock now uses an atomic create and surfaces filesystem errors instead of swallowing them, so a disk-full or permission failure can no longer silently drop you back to the duplicate-connection loop. Corrupt or empty lock files and stale PIDs are reclaimed automatically.

### Changes

- Permission relay: WhatsApp reactions and `yes <id>` / `no <id>` text on a permission prompt now actually approve or deny the pending tool, instead of being a hint that Claude may or may not follow. Approvals are restricted to the DM target so a stray `yes ABCDE` in a group can't trigger a tool. The terminal approval dialog stays active throughout — the WhatsApp channel is additive, never blocking. Pending requests expire after 5 minutes.

## v1.3.9

### Fixes

- Orphaned plugin processes no longer linger after Claude Code exits. `bootstrap.mjs` and `server.ts` now run a PPID watchdog: when the parent dies and the kernel reparents us (to launchd/init), we shut down within ~5s. Closes the source of the long-running orphans that fought new sessions for the WhatsApp auth.
- Two simultaneous Claude Code sessions in the same workspace no longer trigger a status-440 (`connectionReplaced`) reconnect loop. The server now writes a PID lock to `<channel-dir>/server.pid` before opening Baileys; the second instance detects the live owner, stays idle, and emits a single channel notification explaining the situation. Stale locks (owner already dead) are reclaimed automatically.
- Reconnects use exponential backoff with jitter (2s → 4s → 8s … capped at 5 min, ±30% randomization) instead of a fixed 5s delay. Network blips and edge-case collisions resolve in seconds instead of looping at a constant cadence; counter resets after a connection holds for ≥30s.
- The `WhatsApp connected successfully!` channel notification now fires only on the first successful connection of the server's lifetime, not on every reconnect. Stops the agent from receiving (and replying to) hundreds of phantom system messages during transient disconnects. `syslog` still records every open for diagnostics.

## v1.3.8

### Changes

- Interactive multi-choice prompts via `AskUserQuestion` when args are missing:
  - `/whatsapp:configure audio` → pick language (Spanish / English / Portuguese / Auto-detect, "Other" for any ISO code).
  - `/whatsapp:configure audio model` → pick Whisper size (Base / Tiny / Small).
  - `/whatsapp:configure audio quality` → pick level (Balanced / Fast / Best).
  - `/whatsapp:access policy` → pick DM policy (Allowlist / Pairing / Disabled), with recommendation reordered based on current `allowFrom` state.
- Pairing (`/whatsapp:access pair <code>`) and JID operations (`allow` / `revoke` / `add-group` / `remove-group`) still require explicit arguments — never prompted via multi-choice, to avoid prompt-injected approval flows.
- One-shot invocations with args (e.g. `/whatsapp:configure audio es small best`) still execute directly without prompting.

## v1.3.7

### Fixes

- `/whatsapp:access pair <code>` sometimes claimed a valid pending code wasn't in the list when a second pairing arrived after the initial status notification: the skill model relied on cached context from earlier messages instead of re-reading `access.json`. Skill now requires a fresh Read on every invocation, ignoring any prior-context view of pending/allowlist/policy.

## v1.3.6

### Fixes

- State written to wrong project when the plugin is installed in more than one local project: `detectProjectDir()` returned the first `scope: local` entry in `installed_plugins.json` without checking the launch cwd, so QR/auth/inbox collided under a single `.whatsapp/`. Now matches the entry whose `projectPath` equals the cwd Claude Code launched from (forwarded by `bootstrap.mjs`), falling back to the first local entry to preserve behavior for single-install users.

## v1.3.0

### Changes

- Audio deps bundled: `@huggingface/transformers` and `ogg-opus-decoder` now included in main dependencies. No separate install step needed.
- Simplified audio setup: `/whatsapp:configure audio es` only writes config — no npm install or model pre-download step.
- Whisper model downloads on first voice message and is cached permanently.

### Fixes

- Audio transcription not activating after update: caused by Node.js caching failed dynamic imports. Now deps are always available since they're bundled.

## v1.2.1

### Fixes

- Auto-wait on `reconnecting` status instead of asking user to re-run `/whatsapp:configure`.
- Clarified update flow: wait for Claude to respond after `/reload-plugins`, may need a second reload.
- Documented that audio transcription may need re-enabling after plugin update.

## v1.2.0

### Changes

- Conversation logging: dual-format logs per day — JSONL (for RAG/memory) and Markdown (for humans) in `.whatsapp/logs/conversations/`.
- System logging: server events (connections, errors, pairing) in `.whatsapp/logs/system.log`.
- Configurable Whisper model: choose between `tiny` (~39MB), `base` (~77MB, default), or `small` (~250MB) via `/whatsapp:configure audio model <size>`.
- Configurable transcription quality: `fast`, `balanced` (default), or `best` (full precision + beam search) via `/whatsapp:configure audio quality <level>`.
- Chunked transcription: Whisper now processes audio with 30s chunks and 5s stride overlap for complete transcription of longer messages.

### Fixes

- Audio downloads returning 0 bytes: switched from `'buffer'` to `'stream'` mode for `downloadMediaMessage` (Baileys v7 bug).
- Truncated transcriptions: concatenate all Whisper result chunks instead of taking only the first. Reset decoder between calls.
- Missing watchers on first launch: `watchApproved()` and `watchConfig()` were not called in the dep-polling branch, so config changes were never detected.
- Duplicate pairing for same user: Baileys v7 can identify one user with two JID formats (`@lid` and `@s.whatsapp.net`). Gate now checks both, pairing deduplicates across formats, and access skill adds both IDs on approval.
- Silent error swallowing: all media download and transcription catch blocks now log errors to system.log.

## v1.1.0

### Changes

- Voice transcription: optional local speech-to-text via Whisper (cross-platform, no API keys, 99 languages). Enable with `/whatsapp:configure audio` or `/whatsapp:configure audio <lang>`.
- Hot-reload audio config: server detects config changes every 5s — no restart needed.
- Per-project agent isolation: state stored in `.whatsapp/` per project folder. Each folder is an independent agent.
- Reaction commands: 👍 = proceed, 👎 = cancel.
- WhatsApp-native formatting: enforced in MCP instructions (no markdown headers/tables/links).

### Fixes

- First-launch reliability: deps installed from skill foreground instead of MCP background (was timing out).
- Startup speed: skip `npm install` if deps already exist.
- Audio language detection: pass explicit language to Whisper (was defaulting to English).
- Configure skill timeout: foreground install replaces blind 120s wait.

### Security

- Path traversal: sanitize filenames (`safeName`) and MIME extensions (`safeExt`).
- File exfiltration: `assertSendable()` blocks sending auth/access files via reply tool.
- Attachment path: `download_attachment` restricted to inbox directory only.
- Access control: fix substring match → exact match in `assertAllowedChat`.
- File permissions: `access.json` written with 0600, directories with 0700.
- 50 MB attachment size limit.
- Block pairing codes in group chats.
- Validate approved directory entries before sending.
- Corrupt `access.json` recovery: move aside and log.
- Global `unhandledRejection`/`uncaughtException` handlers.
- Prompt injection defense in access skill.

## v1.0.0

Initial release.

- WhatsApp Web connection via QR code scan (Baileys).
- Inbound/outbound messaging with MCP channel protocol.
- Access control: pairing flow, allowlist, disabled modes.
- Media support: photos, documents, audio, video.
- Tools: reply (auto-chunk at 4096 chars), react, download_attachment.
- Session persistence in multi-file auth state.
