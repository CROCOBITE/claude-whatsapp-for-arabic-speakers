# Baselines and status · الخُطُوطُ المَرْجِعِيَّةُ وَالحَالَةُ

*Status date / تَارِيخُ الحَالَةِ: 25 Dec 2026 · ٢٥ دِيسَمْبِرَ ٢٠٢٦ · **register: [project-control.md](project-control.md)** · full status and guide: [../handbook.md](../handbook.md)*

## Baselines · الخُطُوطُ المَرْجِعِيَّةُ

| # | Baseline (EN) | الخَطُّ (AR) | Status · الحَالَةُ |
|---|---|---|---|
| **B0** | WhatsApp, Salma's voice, TV screen, Siri — due **15 Jan 2027** (review 1 Jan) | الوَاتْسَاب، وَصَوْتُ سَلْمَى، وَشَاشَةُ التِّلْفَازِ، وَ«سِيرِي» — المَوْعِدُ ١٥ يَنَايِرَ ٢٠٢٧ | **Code complete, 184/184 tests pass. Real-device acceptance not started.** · اكْتَمَلَ الكُودُ، وَبَقِيَتْ تَجْرِبَةُ الأَجْهِزَةِ الحَقِيقِيَّةِ. |
| B1 | Messenger + external Postgres mirror (CR-01, option A) | «مَاسِنْجَر» وَنَسْخُ البَيَانَاتِ إِلَى «بُوسْتْجِرِيس» | Not started; Meta API research first · لَمْ يَبْدَأْ |
| B2 | Meta apps (Instagram…) | تَطْبِيقَاتُ «مِيتَا» | Not started · لَمْ يَبْدَأْ |
| B3 | Google apps (Gmail, Chat…) | تَطْبِيقَاتُ «جُوجِل» | Not started · لَمْ يَبْدَأْ |
| B4 | Any channel via API or MCP | أَيُّ قَنَاةٍ بِوَاجِهَةٍ أَوْ مُوَصِّلٍ | Not started · لَمْ يَبْدَأْ |
| B6 | Salma for Chrome at work (CR-17) | **Approved 24 Dec, in parallel; go-live 18 Jan 2027** · إِضَافَةُ كُرُومْ |
| B5 | Salma on `whatsupsalma.crocobite.com`: secure access from anywhere, data stays on the PC (CR-13, [plan](b5-web-plan.md)) | سَلْمَى عَلَى النِّطَاقِ الفَرْعِيِّ، وَالبَيَانَاتُ عَلَى الحَاسُوبِ | **Approved 23 Dec, in parallel; VPS bought 24 Dec, deploy Sun 27 Dec; go-live 18 Jan 2027** · اعْتُمِدَ مُوَازِيًا لِـ«صِفْر» |

Schedule and critical path: [critical-path.md](critical-path.md) · المَسَارُ الحَرِجُ.

**CR-13 · approved 23 Dec 2026 — baseline B5, in parallel with B0.** Salma reachable at `whatsupsalma.crocobite.com`: data stays on the home PC; an Egyptian VPS (Link Datacenter) is an encrypted doorway only; Face ID passkey sign-in; read-only first. Gates G0 (open) and G1 (security tests). Go-live 18 Jan 2027. See [b5-web-plan.md](b5-web-plan.md).
طَلَبُ التَّغْيِيرِ CR-13: خَطٌّ مَرْجِعِيٌّ جَدِيدٌ B5 مُوَازٍ لِـ«صِفْر»: سَلْمَى عَلَى النِّطَاقِ الفَرْعِيِّ، وَالبَيَانَاتُ عَلَى الحَاسُوبِ.

## Baseline 0 work packages · حُزَمُ الخَطِّ «صِفْر»

✅ built and unit-tested · 🔶 built, waits for a real device · ⏳ not done

| WBS | Package | State | Where |
|---|---|---|---|
| 1.1–1.4 | Charter, WBS, risks, change log | ✅ | [charter.en.md](charter.en.md) · [charter.ar.html](charter.ar.html) |
| 2.1 | Node 22, Baileys 7.2.4 | ✅ | `package.json` |
| 2.2 | Headless daemon | 🔶 | [operations.md](../operations.md#headless-daemon-no-claude-code) |
| 2.3 | Assistant mode for strangers | ✅ | [access.md](../access.md) |
| 2.4 | Arabic search without diacritics | ✅ | [search-export.md](../search-export.md) |
| 3.1–3.4 | Drafts, self-chat approval, send guard | 🔶 | [human-first.md](../human-first.md) |
| 4.1–4.4 | Q&A base, clarifying loop | ✅ | [qa-base.md](../qa-base.md) |
| 5.1–5.4 | Brain (4 models), importance, spam, Fusha check | 🔶 needs API keys | [assistant-brain.md](../assistant-brain.md) |
| 6.1–6.3 | TV feed, Arabic UI, key and privacy mode | ✅ | [tv.md](../tv.md) |
| 6.4 | Test on the real Samsung TV | ⏳ | — |
| 7.1–7.3 | Salma voice, waqf, broadcast sound, Mushaf spelling of «اللَّٰه» | ✅ | [voice-salma.md](../voice-salma.md) · [khataba-voice.md](../khataba-voice.md) |
| 7.4 | Samples judged by ear | 🔶 spelling 4 chosen; reply samples pending | — |
| 8.1 | Tests | ✅ 201/201 | `npm test` |
| 8.2 | Run guide | ✅ | [operations.md](../operations.md) |
| 8.3 | Siri / CarPlay guide | 🔶 | [siri-carplay.md](../siri-carplay.md) |
| 8.4 | Release on GitHub | 🔶 PR open | — |

**CR-02 · approved 21 Dec 2026 — Windows installer (.exe), inside B0.** One setup file with Node and ffmpeg included, a browser control panel for the number, pairing code, QR and TV link, built on GitHub Actions and published as the `windows-preview` release. Effort ≈ 35, risk ≈ 40; the B0 date does not change. See [windows.md](../windows.md).
طَلَبُ التَّغْيِيرِ CR-02: مُثَبِّتٌ لِـ«وِينْدُوز»، مُعْتَمَدٌ دَاخِلَ الخَطِّ «صِفْر».

**CR-04 · approved 21 Dec 2026 — message archive.** A read-only archive page in the Windows control panel (`127.0.0.1:8790/archive`): every chat and group with names, Arabic-aware search across all messages, paging, and export of one chat as an HTML file. Nothing leaves the PC. A private claude.ai artifact is made only from the chats the owner picks, with Cowork. Inside B0 (effort ≈10, risk low).
طَلَبُ التَّغْيِيرِ CR-04: أَرْشِيفُ الرَّسَائِلِ فِي لَوْحَةِ التَّحَكُّمِ، وَمُسْتَنَدٌ خَاصٌّ لِلْمُحَادَثَاتِ الَّتِي يَخْتَارُهَا المَالِكُ.

**CR-05 · approved 21 Dec 2026 — the brain reads all chats.** `brain.historyScope: "all"`: besides the same chat's history, the model gets up to 8 related messages from other chats as private context, never to be quoted in a draft. Risk: more messages go to the model provider; the owner accepted it. Inside B0 (effort ≈5).
طَلَبُ التَّغْيِيرِ CR-05: يَقْرَأُ العَقْلُ الرَّسَائِلَ ذَاتَ الصِّلَةِ مِنْ كُلِّ المُحَادَثَاتِ، سِيَاقًا خَاصًّا لَا يُنْقَلُ إِلَى المُرْسِلِ.

**CR-06 · approved 22 Dec 2026 — short TV address.** The owner could not type the long link with a TV remote. The TV now opens `http://<computer-ip>` (port 80 when free, else 8787) and enters a six-digit PIN from the control panel once; a one-year cookie remembers it. Five wrong PINs in ten minutes lock the PIN. Inside B0 (effort ≈5, risk low).
طَلَبُ التَّغْيِيرِ CR-06: عُنْوَانٌ قَصِيرٌ لِلتِّلْفَازِ وَرَمْزٌ مِنْ سِتَّةِ أَرْقَامٍ يُكْتَبُ بِالرِّيمُوتِ مَرَّةً وَاحِدَةً.

**CR-07 · approved 22 Dec 2026 — Salma speaks on the TV.** Every new direct message is said in Salma's voice on the TV, the sender's name and the text (owner's choice: every message, name + text); urgent ones are announced as urgent; groups are never spoken; privacy mode says the name only. `tv.speak`: all / urgent / off. One OK press on the remote enables sound. Inside B0 (effort ≈8, risk low).
طَلَبُ التَّغْيِيرِ CR-07: سَلْمَى تَنْطِقُ الرَّسَائِلَ الجَدِيدَةَ عَلَى التِّلْفَازِ، الاسْمَ وَالنَّصَّ، إِلَّا المَجْمُوعَاتِ.

**CR-08 · approved 22 Dec 2026 — the screen on a phone.** The same page opens on the owner's phone (short address + PIN) and keeps the screen on like a video player after one tap; a hint asks to turn the phone sideways. Inside B0 (effort ≈3).
طَلَبُ التَّغْيِيرِ CR-08: الشَّاشَةُ عَلَى الهَاتِفِ، وَتَبْقَى مُضَاءَةً كَمَا فِي «يُوتْيُوب».

**CR-09 · approved 22 Dec 2026 — groups, status and the mind map.** Unconfigured groups and the owner's own sent messages are archived (they were lost), status posts move to their own TV section and are not stored, every TV list scrolls, and a mind map shows today at a glance. The screen also has a phone layout (iPhone 11 and up). Reading only: nothing new is sent. Inside B0 (effort ≈10, risk: more messages are stored on the PC).
طَلَبُ التَّغْيِيرِ CR-09: حِفْظُ رَسَائِلِ المَجْمُوعَاتِ وَمَا يُرْسِلُهُ المَالِكُ، وَقِسْمٌ لِلْحَالَاتِ، وَتَمْرِيرُ القَوَائِمِ، وَخَرِيطَةٌ ذِهْنِيَّةٌ لِلْيَوْمِ، وَشَكْلٌ لِلْهَاتِفِ.

**CR-10 · CR-11 · CR-12 · approved 22 Dec 2026 — easy update, phone QR, phone controls.** From the device test (Cowork, 22 Dec): the owner could not update, had nothing to tap on the iPhone, and the phone page was display-only. Update button in the panel with a checksum check; a QR of the screen link; a big sound button, a sound switch and a retry button; the phone layout in both orientations. Inside B0 (effort ≈8; risk: the update downloads from GitHub, so a wrong release would install the wrong build; mitigated by publishing only on the owner's request and by the SHA-256 check).
طَلَبَاتُ التَّغْيِيرِ CR-10 وَCR-11 وَCR-12: زِرُّ تَحْدِيثٍ فِي اللَّوْحَةِ، وَرَمْزُ QR لِلْهَاتِفِ، وَأَزْرَارٌ وَاضِحَةٌ عَلَى شَاشَةِ الهَاتِفِ بِالطُّولِ وَالعَرْضِ.

**CR-14 · approved 23 Dec 2026 — the screen's archive.** From the owner's phone test: the screen showed nothing after a restart, and the old chats could not be read. Two changes: the inbox refills from the last 7 days, and a new archive tab lists, opens and searches those chats. The archive is locked by its own PIN, asked again for every conversation, and it locks after 2 idle minutes. Face ID replaces the first PIN once B5 is live. Inside B0 (effort ≈2 days, within float). Risk: someone in the room reads the archive. Mitigated by a separate PIN, the per-chat PIN, the idle lock, and privacy mode closing it.
طَلَبُ التَّغْيِيرِ CR-14: أَرْشِيفُ آخِرِ ٧ أَيَّامٍ عَلَى الشَّاشَةِ بِرَقْمٍ سِرِّيٍّ لِفَتْحِهِ وَرَقْمٍ لِكُلِّ مُحَادَثَةٍ، وَامْتِلَاءُ الوَارِدِ بَعْدَ إِعَادَةِ التَّشْغِيلِ.

**CR-15 · approved 24 Dec 2026 — task clarifier.** The owner receives tasks from his head of department as many short, unclear messages and has to ask many questions. Salma collects a burst, builds a task card, and proposes one polite message with at most 5 questions. A confirm-back message follows, and there is a one-time polite template proposing how to assign tasks. The first 10 days are training: drafts only, and the owner's edits become examples. Automatic sending follows only after 10 days, 10 approvals and an explicit command, with a daily cap and quiet hours. Reaching it from work goes through B5 (Chrome only; the company PC allows no installs). Risks: a wrong or impolite message to his manager, mitigated by training, the per-day cap and the off command; company policy on work messages, which the owner checks. The use case comes from the owner's PC through Cowork, anonymized, and never enters this public repository.
طَلَبُ التَّغْيِيرِ CR-15: مُوَضِّحُ المَهَامِّ لِرَسَائِلِ رَئِيسِ القِسْمِ: بِطَاقَةُ مُهِمَّةٍ، وَأَسْئِلَةٌ فِي رِسَالَةٍ وَاحِدَةٍ، وَتَأْكِيدُ الفَهْمِ، وَعَشَرَةُ أَيَّامٍ مِنَ التَّدْرِيبِ قَبْلَ أَيِّ إِرْسَالٍ تِلْقَائِيٍّ.

**CR-17 · approved 24 Dec 2026 — new baseline B6: Salma for Chrome.**
- At work the owner has only Chrome and WhatsApp Web, and cannot install programs. The extension takes the place of the TV and the phone there: it shows the open tasks and the replies Salma prepared at home (CR-15), through the B5 doorway, and fills WhatsApp Web's message box. The owner presses Send.
- It runs in parallel, and its own critical path joins B5's at the tunnel (go-live 18 Jan 2027).
- Security:
  - a revocable device key (90 days), which opens only the tasks feed;
  - the content script never presses Send;
  - the extension asks for the smallest permissions.
- The Web Store listing goes on the owner's own developer account.
- Risks:
  - company IT may block developer mode or extensions; checked first, with the Web Store version as the fallback;
  - WhatsApp Web's page changes and breaks the box filling; a copy button is the fallback.

طَلَبُ التَّغْيِيرِ CR-17: خَطٌّ مَرْجِعِيٌّ جَدِيدٌ B6، إِضَافَةُ كُرُومْ تَعْرِضُ المَهَامَّ وَالرُّدُودَ المُعَدَّةَ، وَتَضَعُ الرَّدَّ فِي صُنْدُوقِ WhatsApp Web، وَأَنْتَ تَضْغَطُ «إِرْسَالٌ».


**Decision · 22 Dec 2026 — the brain without paid keys.** For now the brain is Claude Code on the owner's subscription, model Haiku by default; urgent, long or delicate messages are drafted by an Opus helper. Future updates keep this default. Gemini, DeepSeek and a local model (Ollama) stay as they are and are reviewed next week (around 28 Dec 2026). The Azure DevOps connection is never used in this project.
قَرَارٌ: العَقْلُ الآنَ «Claude Code» بِاشْتِرَاكِ المَالِكِ، بِنَمُوذَجِ «Haiku»، وَ«Opus» لِلرَّسَائِلِ الصَّعْبَةِ؛ وَتُرَاجَعُ «Gemini» وَ«DeepSeek» الأُسْبُوعَ القَادِمَ.

**CR-03 · logged 21 Dec 2026 — Android app (.apk), a new baseline after B0. Closed 25 Dec: superseded by CR-20 (installable PWA).** Not started until B0 is accepted. Open question: WhatsApp runs on the phone itself and the assistant is a linked device, so the app would run on a second phone or tablet, or remote-control the computer.
طَلَبُ التَّغْيِيرِ CR-03: تَطْبِيقُ «أَنْدْرُويْد»، خَطٌّ جَدِيدٌ بَعْدَ «صِفْر».

**Change requests after approval** (logged and approved by the owner): voice replies («صوت / كلاهما CODE»), the secretary reply mode per person and per WhatsApp list, the Mushaf spelling of the word of Majesty. None moved the B0 date.

## Real-device acceptance tests · اخْتِبَارَاتُ القَبُولِ عَلَى الأَجْهِزَةِ

Run these in order. Use the **second number** first (ban risk), then your own number. Each line is one pass/fail.

| # | Test (EN) | الاخْتِبَارُ (AR) | Pass when |
|---|---|---|---|
| T1 | Install `Salma-Assistant-Setup.exe` (or `node daemon.mjs --dir <agent-folder>`), link with the pairing code or QR | رَبْطُ الرَّقْمِ وَمَسْحُ الرَّمْزِ | Connected, survives closing Claude Code — **✅ passed 21 Dec 2026** (Windows installer; first pairing code was rejected, fixed in `a55a249`) |
| T1b | Connection check (read-only counts) | فَحْصُ الاتِّصَالِ | **✅ passed 22 Dec 2026, with findings:** connected; 37 groups and 360 other chats in the store, inbound count grows. Findings: new group messages were not stored (dropped by the gate as unknown groups) and status updates were treated as messages (TV, urgent alerts). Fixed in this PR; re-test after the new build |
| T1c | Archive page (`/archive`) | أَرْشِيفُ الرَّسَائِلِ | Pending: the new build was downloading |
| T1d | `brain.historyScope: "all"` in config.json | العَقْلُ يَقْرَأُ كُلَّ المُحَادَثَاتِ | Pending: set by the new build on first start |
| T2 | A friend messages you; a draft arrives in your self-chat | يُرَاسِلُكَ صَدِيقٌ فَتَصِلُكَ مُسَوَّدَةٌ | Draft with a code; nothing sent to the friend |
| T3 | 👍 the draft | تَضَعُ 👍 | Friend receives the text once |
| T4 | Let the assistant's own message sit in the self-chat | رِسَالَةُ المُسَاعِدِ وَحْدَهَا | It never approves itself |
| T5 | «صوت CODE» and «كلاهما CODE» | الرَّدُّ بِصَوْتِ سَلْمَى | Voice note plays on the phone; «اللَّٰه» sounds right |
| T6 | «قائمة العائلة: صوت», then a family member writes | ضَبْطُ القَائِمَةِ | Prompt shows the saved mode (labels sync on your account) |
| T7 | Open `http://<computer-ip>:8787/tv/?k=<key>` on the Samsung and Android TVs | فَتْحُ الشَّاشَةِ عَلَى التِّلْفَازَيْنِ | Page fills the screen, updates within seconds; «خصوصية» hides text |
| T8 | In the car: "Hey Siri, read my WhatsApp messages", answer "نعم CODE" by voice | «سِيرِي» فِي السَّيَّارَةِ | Reply sent after your spoken approval |
| T9 | Brain with a real key (`brain.provider`) | العَقْلُ بِمِفْتَاحٍ حَقِيقِيٍّ | Importance reason shown; reply fully diacritised |

Record results in the PR or a GitHub issue; a failed line becomes a fix before 1 Jan.

**24 Dec 2026 decisions:** in a team group, Salma's approved replies go to the group (item 4 of the CR-15 setup report). Windows 1.24.0 published as `windows-preview` (commit 95ac5b1). B5 deploy stays on Sun 27 Dec.

**CR-18 · approved 25 Dec 2026 — an easy panel for older users (B0, scope freeze lifted for it by the Product Owner).** No black window; a large-text panel with a status card, four tiles, one task per page, read-aloud and adjustable size. Released as 1.25.0.
طَلَبُ التَّغْيِيرِ CR-18: لَوْحَةٌ سَهْلَةٌ لِكِبَارِ السِّنِّ، بِلَا نَافِذَةٍ سَوْدَاءَ.

**CR-19 · approved 25 Dec 2026 — dark and light mode, and read-aloud for everything on the screen** (Windows panel, TV and phone screen, Android app). Started at once by the Product Owner (freeze lifted).
**CR-20 · approved 25 Dec 2026 — Salma on Android and every device, as an installable web app (PWA).** One reply per card: swipe right to send, left to refuse, up for a shorter reply, down to ask for clarification before a task is made. Voice commands and read-aloud. It must run on PCs, laptops and every phone, including old and low-cost ones (plain ES5, no frameworks, light pages). Supersedes CR-03 (native .apk). Its actions need the owner's strongest sign-in (B5 Face ID); the TV key can never act.
طَلَبَا التَّغْيِيرِ CR-19 وَCR-20: الوَضْعُ الفَاتِحُ وَالدَّاكِنُ وَالقِرَاءَةُ بِالصَّوْتِ؛ وَتَطْبِيقُ وِيبٍ قَابِلٌ لِلتَّثْبِيتِ عَلَى كُلِّ الأَجْهِزَةِ بِالسَّحْبِ.

**25 Dec 2026, late:** security review (attacker's view) done. Signed one-time challenges for the swipe app, and secret paths blocked in agent file tools; see `docs/security-review-2026-12-25.md`. Released as 1.26.1.

**25 Dec 2026, 22:30:** Windows 1.26.1 published (commit 26ad9cf). Scope frozen from 26 Dec until the 1 Jan review. Next milestones: B5 deploy 27 Dec, model choice 28 Dec, device tests by 31 Dec, review gate 1 Jan.

**26 Dec 2026:** Cowork's unattended test installed 1.26.1 on the owner's PC (update in 3 min 13 s, WhatsApp stayed linked, panel, sizes, stop/start, tiles, dark/light, app QR and "screen link cannot act" all passed). Two defects fixed in 1.26.2 (silent read-aloud with no Arabic voice in Chrome; 🛟 icon). Owner steps open: network to Private (Windows is blocking the TV and phone), Claude desktop sign-in for the log counts, PC clock 24 h slow, and the TV and phone tests.
