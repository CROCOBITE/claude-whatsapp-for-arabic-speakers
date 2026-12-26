# Scrum board · لَوْحَةُ السِّكْرَمِ

*Updated 25 Dec 2026, end of sprint 2. Sprint goal (25 Dec – 1 Jan): **"B0 ready for its 1 Jan review, and B5 live."***

Roles:
- **Product Owner:** the owner.
- **Scrum Master and Developer:** Claude Code (main session).
- **Developer:** a second Claude Code session.
- **QA and operations on the home PC:** Cowork.

## ✅ Done (sprint 2: 24–25 Dec)
| Item | Release |
|---|---|
| Five defects from the 1.24.1 report (key in the log, network check, panel guard, update text, store tile) + no-secret-in-logs test | 1.24.2 |
| CR-18 easy panel for older users, no black window | 1.25.0 |
| Security: `list_drafts` scoping, Q&A audience, no credentials in screen URLs | 1.25.1 |
| CR-19 dark and light mode, and read-aloud (panel, screen, app) | 1.26.0 |
| CR-20 swipe app (PWA) for every device, old phones included | 1.26.0 |
| Security review: signed one-time challenges, secret paths blocked | 1.26.1 |
| Docs: handbook, charter revision 2, plan, critical path, Cowork handoffs, security review | — |

## 🔄 In progress
| Item | Owner | Due |
|---|---|---|
| ✅ Cowork's unattended test of 1.26.1: passed; 2 defects fixed in 1.26.2 | QA (Cowork) | 26 Dec |
| Owner steps from the Cowork report: ~~network to Private~~ (✅ 26 Dec), Claude desktop sign-in (for log counts), ~~PC clock~~ (✅ 26 Dec), then B9, C10–C14, C2b, C3b–C3f | Product Owner | before 31 Dec |
| Device tests T1–T9 on the TV and iPhone, plus the swipe app on Android | Product Owner + QA | 31 Dec |

## 📋 To do (sprint backlog)
| Item | Owner | Due |
|---|---|---|
| **B5 deploy day:** VPS hardening, tunnel, Caddy, gate `init`, `check.sh` | Product Owner + Scrum Master | **Sun 27 Dec** |
| PMO work into a **private** repository, with numbers and internal details removed | Product Owner + Scrum Master | Sun 27 Dec |
| Choose the brain model (unblocks CR-15 questions and app "shorter" and "clarify") | Product Owner | 28 Dec |
| Fix what Cowork's report finds | Scrum Master | 29 Dec |
| Review gate | Product Owner | **1 Jan** |

## 🧊 Backlog (after B0 sign-off on 15 Jan)
- "Outbox" page of ready replies (from the QA agent's ready-messages page).
- A signed Windows installer (accepted risk in the security review).
- B1 Messenger + Postgres mirror (CR-01); B2–B4 other channels.

Sprint 2 retrospective: [retro-sprint-2.md](retro-sprint-2.md). Baselines, milestones and logs: [project-control.md](project-control.md).

## Working agreements (retrospectives of 24 and 25 Dec)
- **Definition of Done v2:** tests pass; a Windows smoke test; no secret in logs (automated); every handoff step doable by Cowork or marked OWNER; measured durations.
- **Definition of Ready:** confirm accounts, keys, permissions, and what each agent can click or write, before building; **and for any network feature, what travels over the network and how it is protected on http and HTTPS**.
- **WIP:** at most 2 open PRs.
- **One CR register** (`status.md`).
- **Nothing that names people or the workplace goes into this public repository.**
