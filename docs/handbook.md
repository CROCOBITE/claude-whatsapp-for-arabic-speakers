# Salma — the full handbook · دَلِيلُ سَلْمَى الكَامِلُ

*Status date: 24 December 2026 · تَارِيخُ الحَالَةِ: ٢٤ دِيسَمْبِرَ ٢٠٢٦*
*Maintained by **CrocoBite LLC** · MIT licence, offered as a waqf · رُخْصَةُ MIT، وَقْفًا لِلّٰهِ*

Salma is a personal assistant that runs on **your own PC**, linked to **your own WhatsApp**. She reads your messages, sorts them by importance, and prepares replies. **Nothing is sent without your approval** (human first). She speaks in an Arabic orator's voice, shows everything on the TV and the phone, keeps a searchable archive, turns unclear tasks into clear questions, and, from January, reaches you anywhere through `whatsupsalma.crocobite.com` and a Chrome extension at work.

سَلْمَى مُسَاعِدَةٌ شَخْصِيَّةٌ تَعْمَلُ عَلَى حَاسُوبِكَ أَنْتَ، مَرْبُوطَةٌ بِوَاتْسَابِكَ أَنْتَ: تَقْرَأُ، وَتُرَتِّبُ بِالأَهَمِّيَّةِ، وَتُعِدُّ الرُّدُودَ، وَلَا تُرْسِلُ شَيْئًا إِلَّا بِإِذْنِكَ.

---

**Starting a new session?** Read [pm/NEXT-SESSION.md](pm/NEXT-SESSION.md) first.

## 1. Status update · تَقْرِيرُ الحَالَةِ (24 Dec 2026)

### Baselines · الخُطُوطُ المَرْجِعِيَّةُ
| | Baseline | Status | Date |
|---|---|---|---|
| **B0** | WhatsApp, Salma's voice, TV screen, Siri | 🔶 Built and unit-tested; device tests on the PC/TV/iPhone in progress | Sign-off **15 Jan 2027** (review 1 Jan) |
| **B5** | `whatsupsalma.crocobite.com`: reach Salma from anywhere, data stays on the PC | 🔶 Plan approved (CR-13). Sign-in gate, tunnel scripts, Caddy and G1 checks are written. **VPS bought 24 Dec**; deploy day set for Sun 27 Dec (to be confirmed) | Go-live **18 Jan 2027** |
| **B6** | Salma for Chrome at work | 🔶 Approved (CR-17). Extension written, tested end to end on a mock page, zip built; Web Store upload needs the owner's developer account | Go-live **18 Jan 2027** |
| B1 | Messenger + Postgres mirror (CR-01) | ⏳ not started | after B0 |
| B2 / B3 / B4 | Meta apps / Google apps / any channel by API or MCP | ⏳ not started | later |
| — | Android app (CR-03) | 📝 logged, a new baseline after B0 | later |

### Pull requests, in merge order · طَلَبَاتُ الدَّمْجِ بِتَرْتِيبِهَا
They are stacked, so each one is built on the one before it. Merge them from the top down; GitHub retargets the next PR each time.

| Order | PR | What | State |
|---|---|---|---|
| 1 | #5 | Groups, sent, status, scrolling, mind map, phone layout (CR-09) | ready, from another session |
| 2 | #7 | Easy update, phone QR, phone controls (CR-10, 11, 12) | ready, Windows build ✓ |
| 3 | #10 | Screen archive (7 days, PIN) + inbox refill (CR-14) | ready, Windows build ✓ |
| 4 | #11 | Task clarifier (CR-15) + use-case adjustments | ready, Windows build ✓ |
| 5 | #12 | Wrong PC clock no longer breaks Salma (CR-16) | ready, from another session |
| 6 | #13 | Salma for Chrome (B6, CR-17) | ready, zip ✓ |
| 7 | #14 | B5 deploy scripts, G1 checks, device-test fixes 4–6 | ready |
| any time | #6 | Security hardening, code scanning, docs | ready |
| any time | #8 → #9 | B5 plan and critical path → B5 sign-in gate | ready |

#2 (security handoff notes) is an older docs PR.

### Numbers · بِالأَرْقَامِ
- **Tests:** 239 pass in the main suite, and 17 in the sign-in gate. No failures.
- **Windows installer:** the latest builds `dcee0b8` (CR-15) and `9a81aea` (CR-14) pass their install check. Nothing has been published; the `windows-preview` release still waits for your approval.
- **Chrome extension zip:** built in Actions, 9 KB.

### Waiting on you · مَا يَنْتَظِرُكَ
1. Merge the PRs above, in order.
2. Approve publishing the `windows-preview` release, so that «حَدِّثِ الآنَ» works on the PC.
3. Cowork: install build `dcee0b8` and set `tasks` in `config.json` (handoff file `handoff-cowork-cr15-setup.md`).
4. Deploy day (B5): an SSH key on the VPS user, an A record at Hostinger, and WireGuard for Windows on the PC. Then follow `deploy/README.md`.
5. A model key for the brain and the task clarifier. Free options are reviewed on **28 Dec**.
6. The iPhone's iOS version: Face ID sign-in needs iOS 16 or newer.
7. Chrome Web Store: a developer account in your name, then upload the zip (section 9).

---

## 2. How it fits together · المِعْمَارُ

```mermaid
flowchart LR
  subgraph Home["Home PC · حَاسُوبُ البَيْتِ"]
    WA["WhatsApp link (Baileys)"] --> D["Salma daemon"]
    D --> DB[("SQLite archive · FTS")]
    D --> BR["Brain (model of your choice)"]
    D --> TC["Task clarifier (CR-15)"]
    D --> TV["Screen server :8787"]
    P["Windows panel 127.0.0.1:8790"] --> D
  end
  TVs["TV / phone at home"] -->|"LAN + PIN"| TV
  subgraph VPS["VPS, Cairo · الخَادِمُ"]
    C["Caddy HTTPS"] --> G["Sign-in gate (Face ID)"]
  end
  TV <-->|"WireGuard tunnel opened by the PC"| C
  I["iPhone anywhere"] -->|HTTPS| C
  X["Chrome extension at work"] -->|"HTTPS + device key"| C
  X -->|"fills the box, you press Send"| W["WhatsApp Web"]
  D -->|"drafts → your 👍"| You(("You · أَنْتَ"))
```

- **The PC holds the data.** The VPS is a doorway only: HTTPS, sign-in, and one end of the tunnel. It stores no messages.
- **The PC opens the tunnel itself.** Nothing is opened on the home router, and only the VPS goes through the tunnel.
- **Every message to another person is a draft** until you approve it. The only exception is the task clarifier's automatic mode, which is off until 10 training days, 10 approvals and your command.

---

## 3. Change requests · سِجِلُّ طَلَبَاتِ التَّغْيِيرِ
| CR | Date | What | Baseline |
|---|---|---|---|
| CR-01 | 20 Dec | Messenger + external Postgres mirror | B1 |
| CR-02 | 21 Dec | Windows installer (.exe) and control panel | B0 |
| CR-03 | 21 Dec | Android app (logged) | after B0 |
| CR-04 | 21 Dec | Message archive | B0 |
| CR-05 | 21 Dec | The brain reads all chats | B0 |
| CR-06 | 22 Dec | Short TV address + PIN | B0 |
| CR-07 | 22 Dec | Salma speaks on the TV | B0 |
| CR-08 | 22 Dec | The screen on a phone | B0 |
| CR-09 | 22 Dec | Groups, status, mind map | B0 |
| CR-10/11/12 | 22 Dec | Easy update, phone QR, phone controls | B0 |
| CR-13 | 23 Dec | B5: whatsupsalma.crocobite.com | B5 |
| CR-14 | 23 Dec | The screen's archive (7 days, PIN, PIN per chat) | B0 |
| CR-15 | 24 Dec | Task clarifier for the head of department (+ the use-case adjustments) | B0/B6 |
| CR-16 | 24 Dec | A wrong PC clock no longer breaks Salma (PR #12) | B0 |
| CR-17 | 24 Dec | B6: Salma for Chrome at work | B6 |

The detail of each request is in [pm/status.md](pm/status.md); the user stories for CR-15 are in [pm/cr-15-user-stories.md](pm/cr-15-user-stories.md).

---

## 4. What Salma does · مَا تَفْعَلُهُ سَلْمَى

### 4.1 WhatsApp and human first · الوَاتْسَابُ وَالإِنْسَانُ أَوَّلًا
- She links to your number like WhatsApp Web, keeps the archive on the PC, and never sends without your approval. → [human-first.md](human-first.md), [access.md](access.md), [groups.md](groups.md)
- **Importance:**
  - 3 means urgent: you are alerted at once, it shows on the screen, and Salma says it aloud.
  - 2 means today.
  - 1 means normal: it goes into the digest.
  → [assistant-brain.md](assistant-brain.md)
- **Spam:** you mark a number, Salma sends a short message in Hindi, then blocks it.
- **Approved answers (Q&A base):** replies you approved once can be reused. → [qa-base.md](qa-base.md)

### 4.2 The brain · العَقْلُ
- With Claude Code attached, Claude is the brain. Without it, the daemon asks a model you choose (Claude, Gemini, DeepSeek or OpenAI). The model has **no tools**: it can only choose answer, question, draft, spam or nothing. → [assistant-brain.md](assistant-brain.md)

### 4.3 Salma's voice · صَوْتُ سَلْمَى
- An Arabic orator's voice (Edge TTS «Salma») with full tashkeel and stereo radio sound. Replies can go as text, voice or both, set per person or per list. → [khataba-voice.md](khataba-voice.md), [voice-salma.md](voice-salma.md), [media-voice.md](media-voice.md)

### 4.4 The screen: TV and phone · الشَّاشَةُ
- A Dark Golden Night screen with the inbox, drafts, sent messages, groups, statuses and a mind map. It reads new messages aloud, has a privacy mode, a short address with a PIN, a phone layout in both orientations, and sound controls. → [tv.md](tv.md)
- **The archive tab (CR-14):** the last 7 days, with search. It needs the archive PIN to open, the PIN again for each conversation, and it locks after 2 idle minutes.

### 4.5 Search and archive · البَحْثُ وَالأَرْشِيفُ
- Full-text search in Arabic (tashkeel and alef forms ignored) and English, plus export. The Windows panel has its own archive page. → [search-export.md](search-export.md)

### 4.6 The task clarifier (CR-15) · مُوَضِّحُ المَهَامِّ
- It watches the chats of the people who assign you tasks, including the team group. It waits until they stop writing, then builds a task card: what, why, deliverable, format, deadline, priority, inputs, whom to ask, and when it is done.
- What is missing becomes **one** polite message with at most 5 questions. A confirmation follows, and you get a summary at the end of the day.
- It proposes a quick «حاضر ✅» as soon as he starts writing, so he does not chase you with «؟؟؟؟».
- It works out "ده" and "دول" from the earlier messages.
- **Each person gets 10 training days** before any automatic sending. → [tasks.md](tasks.md)

### 4.7 Windows installer and panel · المُثَبِّتُ وَاللَّوْحَةُ
- One installer with its own Node and ffmpeg. The panel at `127.0.0.1:8790` covers pairing, start and stop, the screen link with its QR and PIN, the archive PIN (shown for 30 seconds), the archive page, updates with a checksum check, and the network and firewall check. → [windows.md](windows.md)

### 4.8 B5: Salma from anywhere · سَلْمَى مِنْ أَيِّ مَكَانٍ
- Sign in with a **Face ID passkey**. The fallback is a password **and** a one-time recovery code. Sessions last 12 hours, and 5 failures lock sign-in for 15 minutes. → [../gateway/README.md](../gateway/README.md)
- The doorway: a Cairo VPS with Caddy, the sign-in gate and WireGuard. → [../deploy/README.md](../deploy/README.md), plan [pm/b5-web-plan.md](pm/b5-web-plan.md)

### 4.9 B6: Salma for Chrome · إِضَافَةُ كُرُومْ
- At work it shows your tasks and prepared replies in a side panel, and fills WhatsApp Web's box. **You press Send.** It uses a revocable device key that opens the tasks feed only. → [../extension/README.md](../extension/README.md), privacy [extension-privacy.md](extension-privacy.md)

### 4.10 Siri · سِيرِي
- → [siri-carplay.md](siri-carplay.md)

---

## 5. Your commands · أَوَامِرُكَ (in your own chat with Salma)
| Command | What it does |
|---|---|
| 👍 / «نعم CODE» | Send the draft |
| 👎 / «لا CODE» | Reject it |
| «تعديل CODE: نَصُّكَ» | Send your corrected text |
| «نص CODE» · «صوت CODE» · «كلاهما CODE» | This time as text, voice or both |
| «نص دائما CODE» … | Remember the reply mode for this person |
| «مزعج +20…» / «فك +20…» | Mark as spam and block / unblock |
| «مهم +20…» / «عادي +20…» | VIP (instant alert) / normal |
| «الملخص» | The digest now |
| «خصوصية» | Privacy mode on the screen (on/off) |
| «قائمة العائلة: صوت» · «القوائم» | Reply mode per list / show the lists |
| «طريقة الرد +20…: نص» | Reply mode for one number |
| «المهام» | Task clarifier status |
| «مهام نموذج» | Propose, once, a polite template for assigning tasks |
| «مهام من N» · «مهام تجاهل N» · «مهام لقب N: يا باشمهندس» | Add, ignore, or set how to address a person who assigns tasks |
| «مهام تلقائي» · «مهام توقف» | Automatic sending on (only after training) / off |

---

## 6. Setting up · الإِعْدَادُ
1. **Windows PC:** run the installer, then pair from the panel with the code or QR. → [windows.md](windows.md)
2. **The screen's archive:** see [open-archive.md](open-archive.md).
3. **TV:** open the short address and type the PIN once with the remote. → [tv.md](tv.md)
3. **iPhone at home:** scan the QR in the panel. iOS older than 26.2 works with GitHub pages and the screen, but not with claude.ai artifacts. → [tv.md](tv.md#on-a-phone-instead-of-the-tv)
4. **Task clarifier:** add `tasks.contacts` (and `tasks.from`) to `config.json`. → [tasks.md](tasks.md)
5. **B5 deploy day:** follow [../deploy/README.md](../deploy/README.md), then run `deploy/vps/check.sh`.
6. **Chrome extension:** load it in developer mode, or install it from the Web Store; then link it with a key from the account page. → [../extension/README.md](../extension/README.md)

Every option: [configuration.md](configuration.md). Everyday running: [operations.md](operations.md). Problems: [troubleshooting.md](troubleshooting.md).

---

## 7. Security and privacy · الأَمَانُ وَالخُصُوصِيَّةُ
- **The data stays on your PC:** the archive, task cards and drafts. The VPS keeps only sign-in keys (hashes) and a sign-in log.
- **Human first:** a draft for every outgoing message; automatic sending only for the task clarifier, after training and your command.
- **The screen:** a long token or a PIN, then a separate archive PIN, and a PIN per conversation. Privacy mode hides all text.
- **B5:** passkey sign-in; password plus one-time code; lockout; `__Host-` cookies; strict CSP; HSTS; a firewall open on only four ports; keys-only SSH; a locked-down service; a tunnel that reaches the PC only.
- **B6:** a device key that reaches the tasks feed only; it never presses Send; the smallest permissions.
- **Your real chats never go into this public repository.** Tests use invented examples, and use cases are anonymized on your PC.
- **Excluded by your rule:** Azure DevOps and company systems and skills.
- Reports and code scanning: [../SECURITY.md](../SECURITY.md), [../PRIVACY.md](../PRIVACY.md).

---

## 8. Project management · إِدَارَةُ المَشْرُوعِ
- Charter and plan: [pm/charter.en.md](pm/charter.en.md), [pm/plan.en.md](pm/plan.en.md)
- Baselines, CRs and work packages: [pm/status.md](pm/status.md)
- Critical path (Gantt): [pm/critical-path.md](pm/critical-path.md)
- B5 plan: [pm/b5-web-plan.md](pm/b5-web-plan.md)
- Chart generator: [pm/tools/critical-path-gen.py](pm/tools/critical-path-gen.py). Cowork handoffs: [handoffs/](handoffs/README.md). PC diagnostic: [../windows/tools/salma-check.ps1](../windows/tools/salma-check.ps1). TV and iPhone guide: [setup-tv-iphone.html](setup-tv-iphone.html) · [PDF](setup-tv-iphone.pdf)
- **Standing rule:** every new user gives one anonymized use case. Its patterns become user stories and invented tests; the case itself is never committed.

---

## 10. The pages (the same files as on claude.ai) · الصَّفَحَاتُ
| Page | In the repository | On claude.ai (PC) |
|---|---|---|
| This handbook, as a page with the architecture drawing | [handbook.html](handbook.html) | https://claude.ai/artifact/UmF59C71VLVjtMWs4fj6mu |
| Critical path | [pm/critical-path.html](pm/critical-path.html) · [md](pm/critical-path.md) | https://claude.ai/artifact/P4e7LrzwgyymAarTRTphE9 |
| Salma on your TV and iPhone | [setup-tv-iphone.html](setup-tv-iphone.html) · [PDF](setup-tv-iphone.pdf) | https://claude.ai/artifact/VNkMMv8VkGwkVvBjfQAgaW |
| What's next | [pm/next.html](pm/next.html) | https://claude.ai/artifact/NJWCdntYXFiznzfgwJ3BXk |
| Charter (Arabic) | [pm/charter.ar.html](pm/charter.ar.html) | https://claude.ai/artifact/BqXCiUe7uqLNb8T2ryHeA5 |

The claude.ai links open only for you. Pages with private chats or company work (the WhatsApp digests, PMO and scrum pages) are **not** in this public repository.

## 9. Publishing the Chrome extension · نَشْرُ الإِضَافَةِ فِي مَتْجَرِ كُرُومْ
The upload has to come from **your own** Chrome Web Store developer account, so Claude cannot do it for you. What is ready:
- the zip (Actions → "Chrome extension zip" → `salma-extension`);
- the store texts and screenshots in [../extension/store/](../extension/store/);
- the privacy policy [extension-privacy.md](extension-privacy.md).

**Steps:**
1. Make a developer account at chrome.google.com/webstore/devconsole (one-time fee).
2. **New item** → upload the zip.
3. Copy the texts from `extension/store/listing.md`, add the screenshots and the 440×280 tile, and paste the privacy policy link.
4. Set visibility to **Unlisted**, then submit for review. The review takes from a few days to a few weeks.
5. **Automatic updates afterwards:** add five secrets to GitHub once. From then on, every tag `ext-vX.Y.Z` uploads and publishes that version. → [../extension/PUBLISHING.md](../extension/PUBLISHING.md)
