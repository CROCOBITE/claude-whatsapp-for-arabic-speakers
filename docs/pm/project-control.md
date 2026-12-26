# Project control register · سِجِلُّ ضَبْطِ المَشْرُوعِ

*CrocoBite LLC · Salma · PMBOK 8 · status date **25 Dec 2026 (22:30 Cairo)** · keep this file current at the end of every session.*

This is the single reference for **baselines, milestones, the timeline, change requests and the logs**. The Gantt chart is generated from `tools/critical-path-gen.py` ([critical-path.md](critical-path.md)); the day-to-day work is on [board.md](board.md).

---

## 1. Baselines · الخُطُوطُ المَرْجِعِيَّةُ
| ID | Baseline | Approved | Baseline end | Forecast | Status | Health |
|---|---|---|---|---|---|---|
| **B0** | WhatsApp, Salma's voice, TV screen, Siri (+ panel, archive, task clarifier, swipe app inside B0 scope by CR) | 19 Dec 2026 (charter) | **15 Jan 2027** | 15 Jan 2027 | Built; device tests pending | 🟡 **at risk**: scope grew by 18 CRs, and T1–T9 are not yet run |
| B1 | Messenger + external Postgres mirror (CR-01) | 19 Dec (CR-01) | after B0 | Feb 2027 | Not started | ⚪ |
| B2 | Meta apps | — | after B1 | — | Not started | ⚪ |
| B3 | Google apps | — | after B2 | — | Not started | ⚪ |
| B4 | Any channel by API or MCP | — | after B3 | — | Not started | ⚪ |
| **B5** | `whatsupsalma.crocobite.com`: reach from anywhere, data stays on the PC | 23 Dec (CR-13), in parallel | **18 Jan 2027** | 18 Jan 2027 | Code ready; VPS bought; deploy 27 Dec | 🟢 |
| **B6** | Salma at work: extension, tasks tab, swipe app | 24 Dec (CR-17), in parallel | **18 Jan 2027** | 18 Jan 2027 | Code ready; needs B5 for use outside the house | 🟢 |

**Scope baseline:** `charter.en.md` (revision 2) + the WBS in `status.md` + the B5 WBS in `b5-web-plan.md`. It changes only through the CR log below.

## 2. Milestones · المَعَالِمُ
| ID | Milestone | Baseline date | Forecast / actual | State |
|---|---|---|---|---|
| M0 | Charter approved (B0) | 19 Dec 2026 | ✅ 19 Dec | Done |
| M0b | First device test on the PC | 22 Dec | ✅ 22 Dec | Done |
| M0c | B5 charter approved (CR-13) | 23 Dec | ✅ 23 Dec | Done |
| M0d | First public Windows release (1.24.0) | — | ✅ 24 Dec | Done |
| M0e | VPS bought | 30 Dec | ✅ 24 Dec (early) | Done |
| M0f | Security reviews 1 and 2 | — | ✅ 25 Dec (1.25.1, 1.26.1) | Done |
| **Q2** | **B5 deploy day** (hardening, tunnel, HTTPS) | **27 Dec** | 27 Dec | Planned |
| — | Brain model chosen | 28 Dec | 28 Dec | Planned (owner) |
| — | Device tests T1–T9 done | 31 Dec | 31 Dec | In progress |
| **M1** | **B0 review gate** | **1 Jan 2027** | 1 Jan | Planned |
| Q6 | B5 security gate G1 | 5 Jan | 5 Jan | Planned |
| **M2** | **B0 sign-off** | **15 Jan 2027** | 15 Jan (at risk) | Planned |
| **M3** | **B5 go-live** | **18 Jan 2027** | 18 Jan | Planned |
| **M4** | **B6 go-live** | **18 Jan 2027** | 18 Jan | Planned |

## 3. Timeline · الجَدْوَلُ الزَّمَنِيُّ
| Period | Sprint | Goal | Result |
|---|---|---|---|
| 19–20 Dec | Sprint 0 | Research, charter, core build | ✅ Charter approved; daemon, drafts, Q&A, brain, TV, voice |
| 21–23 Dec | Sprint 1 | Installer, archive, TV, phone, groups, update; B5 plan and gate | ✅ CR-02…14; retrospective of 24 Dec |
| 24–25 Dec | Sprint 2 | Fixes, task clarifier, easy panel, themes, swipe app, security | ✅ Releases 1.24.0 → 1.26.1; [retro-sprint-2.md](retro-sprint-2.md) |
| **26 Dec – 1 Jan** | **Sprint 3** | **B5 live, device tests, B0 ready for review** (scope frozen) | In progress |
| 2–14 Jan | Sprint 4 | Fixes from tests, G1 security, owner acceptance | Planned |
| 15–18 Jan | Release | B0 sign-off (15th); B5 and B6 acceptance (16–17th) and go-live (18th) | Planned |

## 4. Change request log · سِجِلُّ طَلَبَاتِ التَّغْيِيرِ
| CR | Date | Request | Decision | Impact | Status |
|---|---|---|---|---|---|
| CR-01 | 19 Dec | External Postgres database | Approved, option A, in B1 | Moves to B1; B0 date unchanged | Planned (B1) |
| CR-02 | 21 Dec | Windows installer (.exe) and panel | Approved | +1 day; B0 | ✅ Done |
| CR-03 | 21 Dec | Android app (.apk) | Logged; **superseded by CR-20 (PWA)** | — | Closed (replaced) |
| CR-04 | 21 Dec | Message archive | Approved | B0 | ✅ |
| CR-05 | 21 Dec | Brain reads all chats | Approved | B0 | ✅ |
| CR-06 | 22 Dec | Short TV address + PIN | Approved | B0 | ✅ |
| CR-07 | 22 Dec | Salma speaks on the TV | Approved | B0 | ✅ |
| CR-08 | 22 Dec | Screen on a phone | Approved | B0 | ✅ |
| CR-09 | 22 Dec | Groups, status, mind map | Approved | B0 | ✅ |
| CR-10/11/12 | 22 Dec | Easy update, phone QR, phone controls | Approved | B0 | ✅ |
| CR-13 | 23 Dec | New baseline B5 (`whatsupsalma`) | Approved, in parallel | New baseline; go-live 18 Jan | 🔶 Deploy 27 Dec |
| CR-14 | 23 Dec | Screen archive tab (7 days, PINs) | Approved | B0 | ✅ |
| CR-15 | 24 Dec | Task clarifier (10 training days per person) | Approved, with use-case adjustments | B0/B6; needs a model | 🔶 Waiting for the model (28 Dec) |
| CR-16 | 24 Dec | Wrong PC clock tolerated | Approved | B0 | ✅ |
| CR-17 | 24 Dec | New baseline B6 (Chrome extension) | Approved; **no Web Store** | New baseline | ✅ Code; use via B5 |
| CR-18 | 25 Dec | Easy panel for older users, no black window | Approved; **freeze lifted by the PO** | B0 schedule risk ↑ | ✅ 1.25.0 |
| CR-19 | 25 Dec | Dark and light mode, read-aloud everywhere | Approved; freeze lifted | B0/B6 | ✅ 1.26.0 |
| CR-20 | 25 Dec | Swipe app (PWA) for every device, old phones included | Approved; freeze lifted | B6; replaces CR-03 | ✅ 1.26.0; Android test pending |

**Rule from 26 Dec:** no new CRs until the 1 Jan review (scope freeze, retrospective B1). New ideas go to the backlog on the board.

## 5. Risk register · سِجِلُّ المَخَاطِرِ
| ID | Risk | P | I | Response | Owner | Trend |
|---|---|---|---|---|---|---|
| R1 | WhatsApp bans the number (unofficial link) | M | H | Human first; paced replies; no bulk sends | PO | → |
| R2 | **B0 sign-off slips** because of scope growth and pending device tests | **H** | H | Scope freeze until 1 Jan; unattended Cowork tests first; OWNER steps in one sitting | PO + SM | ↑ |
| R3 | No brain model, so CR-15 and app rewrites can't run | H | M | Decide 28 Dec; free options reviewed | PO | → |
| R4 | VPS deploy problems (DNS, ports, tunnel) | M | M | Scripts rehearsed locally; `check.sh`; Caddy validated | SM | ↓ |
| R5 | Home Wi-Fi sniffing | M | M | App key never on the wire (signed challenges); screen data accepted risk; B5 HTTPS outside | SM | ↓ |
| R6 | Prompt injection via contacts | M | M | Tool-less brain; scoped tools; secret paths blocked; drafts need approval | SM | ↓ |
| R7 | Company IT blocks developer mode | M | L | Tasks tab and PWA need no install | PO | → |
| R8 | Old phones can't run the app | L | M | ES5, XHR, touch + keys; tested at 320 px | SM | ↓ |
| R9 | Private data reaches the public repo | L | H | Privacy check before every push; PMO work to a private repo | All | → |
| R10 | Release supply chain (GitHub account compromise) | L | H | 2-step verification; checksum; future signed installer | PO | → |

## 6. Issue log · سِجِلُّ القَضَايَا
| ID | Issue | Opened | Owner | Status |
|---|---|---|---|---|
| I1 | No model key | 24 Dec | PO | Open: decide 28 Dec |
| I2 | Cowork has no terminal and cannot click `chrome://` | 24 Dec | SM | Mitigated: OWNER steps and an unattended prompt |
| I3 | PC clock 7 h 35 m slow | 24 Dec | PO | ✅ Fixed by hand; CR-16 tolerates it |
| I4 | Cowork report on 1.26.x | 25 Dec | QA | ✅ Received 26 Dec: 1.26.1 installed (update in 3 min 13 s), WhatsApp stayed linked; 2 defects fixed in 1.26.2; owner steps left (below) |
| I7 | PC network set to **Public**: Windows blocks the TV and phone | 26 Dec | PO | Open: set it to Private before device tests |
| I8 | No draft since 24 Dec 19:27 (digests continue); cause unknown without `daemon.log`, likely no model attached | 26 Dec | PO + SM | Open: check the log after the Claude desktop sign-in; linked to I1 |
| I9 | PC clock exactly 24 h slow (Salma corrects for it) | 26 Dec | PO | ✅ Fixed by the owner, 26 Dec |
| I5 | PMO work must move to a private repository | 25 Dec | PO + SM | Open: 27 Dec |
| I6 | Device tests T1–T9 not run | 22 Dec | PO + QA | Open: 31 Dec |

## 7. Decision log · سِجِلُّ القَرَارَاتِ
| Date | Decision | By |
|---|---|---|
| 19 Dec | Charter approved; Salma's voice first; MIT, offered as a waqf | PO |
| 23 Dec | B5 in parallel; the PC keeps the data; VPS in Egypt; Face ID sign-in | PO |
| 24 Dec | CR-15: 10 training days per person; group replies go to the group | PO |
| 24 Dec | No Chrome Web Store | PO |
| 24 Dec | B5 deploy Sun 27 Dec (kept on 24 Dec when 15 Jan was mentioned) | PO |
| 25 Dec | CR-18/19/20 started immediately (freeze lifted); PWA instead of an .apk | PO |
| 25 Dec | Maintainer: CrocoBite LLC; no names, only positions, in project documents | PO |
| 25 Dec | PMO work goes to a private repository on 27 Dec, with numbers and internal details removed | PO |
| 25 Dec | Security fixes not committed until the PO's go-ahead; then released (1.25.1, 1.26.1) | PO |

## 8. Release log · سِجِلُّ الإِصْدَارَاتِ
| Version | Date | Content | Commit |
|---|---|---|---|
| 1.24.0 | 24 Dec | All PRs merged: archive, task clarifier, clock fix, extension, B5 scripts | 95ac5b1 |
| 1.24.1 | 24 Dec | One instant reply per chat, which expires; panel Stop/Start | 632fb48 |
| 1.24.2 | 25 Dec | Screen key not logged (replaced once); network check; panel from a link | a416bd1 |
| 1.25.0 | 25 Dec | Easy panel for older users, no black window (CR-18) | 7d8d21f |
| 1.25.1 | 25 Dec | Security: drafts scoped, Q&A audience, no credentials in URLs | d72e8c0 |
| 1.26.0 | 25 Dec | Dark/light and read-aloud (CR-19); swipe app (CR-20) | 9d9e6a8 |
| 1.26.1 | 25 Dec | Security review: signed app challenges; secret paths blocked | 26ad9cf |
| **1.26.2** | 26 Dec | Cowork findings: read-aloud says when there is no Arabic voice; 🆘 icon | (this release) |

## 9. Lessons learned (short) · الدُّرُوسُ
Details are in `retro-sprint-2.md`:
- check that an account or permission exists before building (the Web Store);
- put the security of network features in the Definition of Ready;
- use fresh screenshot file names;
- keep the scope frozen near a milestone.
