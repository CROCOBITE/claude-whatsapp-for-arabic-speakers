# Project Charter and Scope Baseline — Personal Omni-Channel Assistant

> English translation of the approved Arabic charter ([charter.ar.html](charter.ar.html)). If the two differ, the Arabic original is the reference.
> Method: PMI, *PMBOK Guide* 8th edition. Approved on **19 December 2026**. Licence: MIT, offered as a waqf for the sake of Allah.

**All your messages in one place, and no reply goes out without your permission.**

The end goal is an omni-channel inbox for **one person**: the kind of system companies build for their customers. We start with WhatsApp, because its foundation already exists in this project, then add the other channels one by one.

This document follows the PMI method: the charter, then the scope statement, then the work breakdown structure (WBS) and its dictionary. Once approved, those last three together are the **Scope Baseline**.

**Status:** the charter was approved on 19 December 2026, so Baseline 0 (WhatsApp and voice) is now the approved baseline. Every change after this goes through a change request.

**Revision 2 — 25 December 2026 · CrocoBite LLC.** Two baselines were added (B5 and B6), and change requests CR-02 to CR-18 were approved. The sections below are updated; the original text is kept where it still holds.

## Five baselines in three months

Each baseline is a separate release that is approved on its own. We do not start a baseline until the one before it is approved.

| # | Baseline | Content |
|---|---|---|
| **B0** | WhatsApp and voice (**approved, due 15 Jan 2027**) | The WhatsApp assistant and Salma's oratory voice first, then the TV screen and Siri. |
| B1 | Messenger and the external database | The second channel in the unified inbox, and every message copied to an external Postgres database (change request CR-01). |
| B2 | Meta apps | Instagram and the rest of Meta's apps. |
| B3 | Google apps | Gmail, Google Chat and similar. |
| B4 | Any channel | From anywhere, through an API or an MCP connector. |
| **B5** | Salma from anywhere (**approved 23 Dec, in parallel with B0; go-live 18 Jan 2027**) | `whatsupsalma.crocobite.com`. Data stays on the home PC; an Egyptian VPS is an encrypted doorway only; Face ID sign-in (CR-13). |
| **B6** | Salma at work (**approved 24 Dec, in parallel; go-live 18 Jan 2027**) | The tasks and prepared replies beside WhatsApp Web: a Chrome extension in developer mode, or the screen's tasks tab with no install (CR-17). |

> **Note for B1 and B2.** Meta does not open its official API for messages on personal accounts: Messenger is open for Pages, and Instagram for business accounts. The three-model team will research this before B1, and then you decide.

## Project Charter — authorisation to start

**Purpose.** A personal assistant that reads your messages, sorts them, and writes the reply in fully diacritised Classical Arabic, and sends it only with your permission: it saves your time without taking your decisions away.

**Problem today.** Many messages across scattered channels, repeated questions that take your time, spam, and no single place to see everything.

**Success criteria**
- No reply is sent without your 👍, except an answer you already approved in the knowledge base.
- The assistant never invents an answer that is not in the knowledge base.
- Every Arabic reply is in diacritised Classical Arabic that you are satisfied with.
- You see the messages and their states on the two TV screens.

**Roles and authority**
- **Sponsor / Owner:** you. You approve the scope and every change.
- **Project manager:** Claude. Plans and coordinates the team, and does not change scope without your permission.
- **Team:** Haiku, Sonnet and Opus.

**Licence.** Open source under the MIT licence: anyone may use, modify and distribute it free of charge. Its only condition is that the licence text and the original author's name stay with the code; your name is added beside it.

**Budget.** Not defined. Known so far: the voice is free, or ElevenLabs with a limited free quota. Every model used as the "brain" needs a paid key, billed by usage.

**Milestones.** Charter approval: 19 Dec 2026. Review: 1 Jan 2027. Baseline 0 complete: 15 Jan 2027. Baselines 1–4 follow in the rest of the three months; their dates are not set yet.

## Scope Statement — what is in and what is out

**In scope**
- The WhatsApp assistant on your number, approvals from your chat with yourself, and a second number as a fallback.
- The question-and-answer knowledge base, and asking the sender for details on your behalf.
- Sorting what is important, and handling spam with a reply in Hindi followed by a block.
- A brain with four models: Claude, Gemini, DeepSeek and ChatGPT.
- The TV screen, and Salma's voice or ElevenLabs.
- Running on your computer or any server, with the code on GitHub.

**Exclusions**
- Telegram, for now.
- Other channels in Baseline 0 (they are in Baselines 1–4).
- A dedicated CarPlay app (Siri is enough).
- An app installed on the TV (a web page is enough).
- Recitation equal to a skilled Qur'an reciter.
- Threats of police or court action.

**Constraints**
- The WhatsApp library is unofficial, so the number may be banned.
- The project is MIT-licensed, so no code with an incompatible licence is copied into it.
- Baseline 0 is due 15 Jan 2027; all baselines within three months.
- Skills and code from GitHub only with MIT-compatible licences.
- Node 22 or later.

**Assumptions**
- Your computer or server stays online.
- Both TVs are on the same home network.
- You write the first questions and answers, or we build them together.

## Work Breakdown Structure — nine control accounts

Each heading is a control account; under it are work packages, the lowest level at which effort is estimated and managed. Account 9 holds planning packages: their content is known, their activities are not detailed yet.

| Account | Packages |
|---|---|
| **1.0 Project management** | 1.1 Charter and scope statement · 1.2 WBS and dictionary · 1.3 Risk register and change log · 1.4 Report after each phase |
| **2.0 Foundation** | 2.1 Upgrade Node and install the WhatsApp library · 2.2 Standalone always-on runtime · 2.3 "Assistant" mode for messages from strangers · 2.4 Arabic search without diacritics |
| **3.0 Human first** | 3.1 Saved reply drafts · 3.2 Approval from your chat with yourself · 3.3 Second number as fallback · 3.4 No sending without permission, enforced in the code |
| **4.0 Knowledge base** | 4.1 Q&A table · 4.2 Matching a question to an answer · 4.3 Asking the sender: twice, then escalate to you · 4.4 Managing the base from WhatsApp |
| **5.0 Intelligence** | 5.1 Brain interface for four models · 5.2 Importance with a stated reason · 5.3 Spam handling · 5.4 Diacritised Classical Arabic replies with a grammar check |
| **6.0 TV screen** | 6.1 Live feed server · 6.2 Arabic interface for both screens · 6.3 Access key and hiding text · 6.4 Test on the real Samsung TV |
| **7.0 Voice** | 7.1 Free Salma voice and ElevenLabs · 7.2 Simulated pauses and elongation · 7.3 Stereo broadcast sound · 7.4 Samples you judge by ear |
| **8.0 Delivery** | 8.1 Tests · 8.2 Run guide for computer and server · 8.3 Siri-in-the-car guide · 8.4 Release on GitHub |
| **9.0 Future channels** | 9.1 B1: Messenger and external DB · 9.2 B2: Meta apps · 9.3 B3: Google apps · 9.4 B4: any API or connector |

## WBS Dictionary — the five riskiest packages

The remaining packages are detailed before each one starts. Effort and risk are out of 100, estimated by Opus.

| ID | Work description | Acceptance criterion | Owner | Effort / Risk |
|---|---|---|---|---|
| 2.2 | The program currently exits when Claude Code closes. Build a standalone runtime with a single instance. | Keeps running after Claude Code closes, and comes back after the computer restarts. | Opus | 30 / 45 |
| 2.3 | Messages from strangers are currently dropped and they get a pairing code. Add a mode that stores and sorts them with no automatic reply. | The stranger's message is saved, and nothing reaches them without your permission. | Opus | 20 / 40 |
| 3.2 | The assistant records the ID of every message it sends, so anything in your self-chat that it did not send is from you. | Your 👍 sends the reply; an assistant message can never approve itself. | Opus | 25 / 45 |
| 4.3 | If details are missing it asks the sender, then answers from the knowledge base only. | After two questions with no answer in the base, the message is escalated to you; no answer is invented. | Opus | 35 / 50 |
| 5.4 | The brain writes the reply with full diacritics following the Salma skill rules, then checks the grammar in a second pass. | No letter without diacritics, and you are satisfied with a sample of replies. | Opus | 25 / 60 |

## Phases — with an approval gate after each

Hybrid approach: scope and milestones are planned up front; building happens in small increments you see and try after each one.

| Phase | Content | Gate |
|---|---|---|
| M1 Initiation and research | Done 19 Dec: the plan, the three-model research, this charter. | Your approval of the charter. |
| M2 Foundation and human first | Accounts 2 and 3. | You try approvals on your number. |
| M3 Knowledge and intelligence | Accounts 4 and 5; review on 1 Jan. | You are satisfied with the Arabic of the replies and the knowledge-base answers. The WhatsApp assistant works here. |
| M4 Voice, then screen | Account 7 first, then 6. | You hear Salma's samples and see the screen. **Baseline 0 completes here, 15 Jan.** |
| M5 Omni-channel | Account 9, one baseline after another, in the rest of the three months. | The end goal. |

## Team and responsibilities (RACI)

R = responsible, A = accountable, C = consulted, I = informed.

| Work | You | Claude | Haiku | Sonnet | Opus |
|---|---|---|---|---|---|
| Approving scope and changes | A | R | — | — | C |
| Searching open-source code | I | A | R | R | C |
| Design and review | C | A | — | C | R |
| Writing code | I | A | — | R | C |
| Testing | C | A | R | R | C |
| Accepting each phase | A | R | — | — | I |

## Risk Register — the biggest is a number ban

| Risk | Impact | Response |
|---|---|---|
| WhatsApp bans your number because of automated replies | High | Replies only with your permission, and paced; test first on the second number. |
| An assistant message is mistaken for your approval | High | Match message IDs, with dedicated tests before going live. |
| A grammar mistake | Medium | A second checking pass; your approval is the final check. |
| The voice does not reach what you want | Medium | Early samples before the full build; ElevenLabs as the alternative. |
| The old Samsung browser cannot show the screen | Medium | Simple, compatible code, and an early test on your TV. |
| Cost of model keys | Low | A monthly cap you set, and a counter on the screen. |

## Change Control — no scope creep, no gold plating

- **Every new request is logged first.** A new feature goes into the change log with its effect on effort and risk; then you decide: add it now, or move it to a later release.
- **Scope creep** is work added without approval. Prevented by writing code only for a package in the approved WBS.
- **Gold plating** is the team adding something you did not ask for because it is "useful". If the team sees a good idea, it raises it to you as a change request and does not build it.

## Change Log

**CR-01 · approved 19 Dec 2026 — a separate external database**

- *Request:* the assistant runs 24 hours a day on a server, connected to a separate external database rather than a file on the device.
- *Current state:* the project stores data in a local file, which the server reads synchronously in about twenty places.
- *Option A (recommended):* keep the local file as a fast store, and copy every message and draft to an external Postgres database, which becomes the hub the screen and future channels read from. Effort ≈ 30, risk ≈ 30.
- *Option B:* move all storage to Postgres. Effort ≈ 60, risk ≈ 55, because every read site is rewritten.
- *Decision:* **Option A, in Baseline 1 with Messenger.** The Baseline 0 date does not change.

**CR-02 to CR-18 (20–25 Dec 2026), all approved by the owner.** Each one was logged with its effect on effort and risk, and a design was shown before any code.

| CR | Date | What | Baseline |
|---|---|---|---|
| CR-02 | 21 Dec | Windows installer and control panel | B0 |
| CR-03 | 21 Dec | Android app, logged only | after B0 |
| CR-04 / 05 | 21 Dec | Message archive; the brain reads all chats | B0 |
| CR-06 / 07 / 08 | 22 Dec | Short TV address + PIN; Salma speaks on the TV; the screen on a phone | B0 |
| CR-09 | 22 Dec | Groups, status posts, mind map | B0 |
| CR-10 / 11 / 12 | 22 Dec | Easy update, phone QR, phone controls | B0 |
| CR-13 | 23 Dec | New baseline B5: Salma from anywhere | B5 |
| CR-14 | 23 Dec | The screen's archive tab (7 days, a PIN, and the PIN again for each chat) | B0 |
| CR-15 | 24 Dec | Task clarifier for the person who assigns tasks (10 training days per person) | B0 / B6 |
| CR-16 | 24 Dec | A wrong PC clock no longer breaks Salma | B0 |
| CR-17 | 24 Dec | New baseline B6: Salma at work | B6 |
| CR-18 | 25 Dec | An easy panel for older users; no black window | B0 |

Releases so far: Windows **1.24.0, 1.24.1, 1.24.2, 1.25.0**.

## Recorded decisions

1. **Approval:** you approved the charter on 19 Dec 2026.
2. **Priority:** Salma's oratory voice first; no Telegram for now.
3. **Skills:** from anywhere on GitHub, provided the licence is MIT-compatible.
4. **Budget:** not defined yet; the VPS for B5 was bought on 24 Dec.
5. **B5 in parallel with B0** (23 Dec). The PC keeps the data; the VPS is in Egypt (Link Datacenter); Face ID sign-in, with a password plus recovery codes as fallback.
6. **CR-15:** every message to the task assigner is a draft for 10 training days per person; group replies go to the group (24 Dec).
7. **No Chrome Web Store** (24 Dec): the extension runs in developer mode, or through the screen's tasks tab.
8. **B0 scope freeze until the 1 Jan review** (retrospective of 24 Dec), lifted by the owner only for CR-18.
9. **Maintainer:** CrocoBite LLC (25 Dec).

*Document dated 19 December 2026, approved the same day; revision 2 on 25 December 2026. Open source under the MIT licence. Built on the plan page and the research results.*
