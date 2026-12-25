# Sprint 2 retrospective · مُرَاجَعَةُ السِّبْرِنْتِ الثَّانِي (24–25 Dec 2026)

*CrocoBite LLC · Salma project. Positions only. Method: PMP lectures 7 (agile), 4 (scope), 9 (communication) and 10 (team, change, governance). Sprint 1 actions are checked first.*

## Sprint 1 actions: did we do them?
| # | Action | Result |
|---|---|---|
| A1 | Fix the 5 defects from the QA report | ✅ 1.24.2 |
| A2 | Definition of Done v2 + no-secret-in-logs test | ✅ test in `tests/no-secrets-in-logs.test.ts` |
| A3 | Definition of Ready | 🔶 used for the Web Store (dropped early) and for Cowork's limits; not yet for the model choice |
| A4 | WIP at most 2 open PRs | ✅ held all sprint |
| A5 | One CR register | ✅ CR-16 clash fixed; CR-18…20 numbered by the main session |
| A6 | B0 scope freeze until 1 Jan | ❌ **lifted twice** by the Product Owner (CR-18, then CR-19 and CR-20) |
| A8 | Handoffs state what Cowork cannot do | ✅ OWNER steps marked; an unattended version too |
| A9 | Short summaries first | 🔶 better, still long |
| A10 | Privacy rule | ✅ held; workplace content was refused twice and kept private |

## What went well · مَا نَجَحَ
- **Six releases in two days** (1.24.2 → 1.26.1), each with tests and a Windows smoke test. 271 tests, with code scanning green.
- **Security improved three times:**
  - the Product Owner's external review (drafts, Q&A audience, screen credentials);
  - the attacker's-view review (Wi-Fi capture of the app key; secret files);
  - DoD v2, which catches secrets in logs.
- **Human first held:** no reply was ever sent without the Product Owner. The swipe app sends only after a swipe plus 5 seconds, and the TV can never act.
- **Accessibility:** the easy panel for older users, dark and light modes, read-aloud everywhere, and a light ES5 app that works on old, low-cost phones.
- **Design before code** every time (CR-18, CR-20 mock-ups approved first).

## What did not go well · مَا لَمْ يَنْجَحْ
| # | Problem | Lecture |
|---|---|---|
| P1 | **Scope kept growing** while B0's device tests T1–T9 are still not done. Every CR was approved, but the 15 Jan sign-off is now at risk. | 4, 10 |
| P2 | **The first version of the swipe app sent its key over plain Wi-Fi.** It was caught by our own review the same day, but it should have been in the design. | 7 (DoD), 10 |
| P3 | **Test screenshots were stale twice** (same file name, cached image), which nearly hid a blank-screen bug. | 7 |
| P4 | **There is still no model key**, so "shorter", "clarify" and the CR-15 questions can't run for real. | 10 (dependency) |
| P5 | **Very long sessions and messages**; the Product Owner gave many requests mid-task. | 9 |

## Actions for sprint 3 · الإِجْرَاءَاتُ
| # | Action | Owner | Due |
|---|---|---|---|
| B1 | **Real scope freeze:** only B5 deploy, device tests, Cowork findings and security fixes until 1 Jan. New ideas go to the backlog on the board. | Product Owner | until 1 Jan |
| B2 | **Security in the Definition of Ready:** every new network feature states, before code, what travels over the network, and how it is protected on plain http and on HTTPS. | Scrum Master | now |
| B3 | Screenshots always use new file names; the page is checked for errors and size, not only by eye. | Scrum Master | now |
| B4 | Choose the brain model. | Product Owner | 28 Dec |
| B5 | One request at a time where possible; the Scrum Master confirms the order back in one line. | Product Owner + Scrum Master | now |
| B6 | Run the device tests T1–T9 with Cowork's unattended test first, and the OWNER steps in one sitting. | Product Owner + QA | 31 Dec |

## Next sprint goal · هَدَفُ السِّبْرِنْتِ الثَّالِثِ (26 Dec – 1 Jan)
**B5 live (Sun 27 Dec), device tests done, and B0 ready for the 1 Jan review.**
