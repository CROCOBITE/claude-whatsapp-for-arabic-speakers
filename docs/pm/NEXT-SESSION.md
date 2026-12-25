# Next session: start here · ابْدَأْ مِنْ هُنَا

> **Sunday 27 Dec session:** B5 deploy (`deploy/README.md`) · private PMO repository (numbers and internal details removed) · Cowork 1.26.2 report · then the owner steps from the board. Windows is at **1.26.2**.
>
> **Full engineering handover (architecture, security process, status): [../HANDOVER.md](../HANDOVER.md).**
> **Baselines, milestones, timeline, CR log and the risk, issue, decision and release logs: [project-control.md](project-control.md).** Update it at the end of every session.

*Updated 25 Dec 2026, late: Windows **1.26.1** (easy panel, dark/light and read-aloud, the swipe app, two security reviews). Scrum board: [board.md](board.md). Read this first, then [../handbook.md](../handbook.md).*

## Where things stand
- **`main` holds everything.** Windows **1.24.1** is published (`windows-preview`, commit `632fb48`). Tests: 250 main + 17 gateway, all pass.
- **The owner's PC:** Cowork installed build `dcee0b8` (CR-15) and set up `tasks`. The PC clock is now **fixed by hand**. The next Cowork run is [../handoffs/2026-12-24-update-1.24.1-check.md](../handoffs/2026-12-24-update-1.24.1-check.md); **its report is awaited**.
- **No model key yet:** questions and task cards are not written. Free options are reviewed on **28 Dec**.
- **B5:** VPS bought (Link Datacenter, Cairo). **Deploy day is Sun 27 Dec**, and a reminder is set in the old session at 08:30 Cairo. Follow [../../deploy/README.md](../../deploy/README.md), then run `deploy/vps/check.sh`.
- **B6:** the Chrome extension is ready (zip in Actions), but **the owner cannot publish on the Chrome Web Store**. So:
  1. Developer mode on the work PC, if the company allows it ([../handoffs/2026-12-24-chrome-extension-install.md](../handoffs/2026-12-24-chrome-extension-install.md)).
  2. **Without any install:** the screen's new **«📋 المَهَامُّ»** tab (24 Dec) shows the same tasks and ready replies with a copy button. At work, open `https://whatsupsalma.crocobite.com` after Face ID (once B5 is live), copy the reply, and paste it into WhatsApp Web.
  3. The `extension-publish.yml` workflow stays unused until a Web Store account exists.

## Owner decisions on record
- B5 runs in parallel with B0; the VPS is in Egypt; the PC keeps the data; Face ID plus password and recovery codes.
- CR-15: 10 training days per person before any automatic sending; group replies go **to the group**.
- Never: Azure DevOps or company systems, real chats in this public repository, publishing without asking.

## Working agreements from the 24 Dec retrospective
- **Definition of Done v2:** tests pass, a Windows smoke test, no secret in any log (automated test), every handoff step doable by Cowork, measured durations.
- **Definition of Ready:** confirm accounts, keys, permissions and what each agent can click or write before building.
- **WIP:** at most 2 open PRs, no stack deeper than 2.
- **One CR register** (`status.md`), numbered by the main session.
- **B0 scope freeze until 1 Jan:** only fixes, the B5 deploy and the T1–T9 tests.
- **Handoffs:** Cowork has no terminal, cannot click `chrome://` pages, and writes only in connected folders; give those steps to the owner.
- **Privacy:** nothing that names people or the workplace goes into this repository.

## First things next time
1. Read Cowork's 1.24.1 report; fix what it finds.
2. **Sun 27 Dec: deploy B5 together** (SSH key, A record at Hostinger, `setup.sh`, the WireGuard PC script, `add-pc.sh`, the screen key, gateway `init`, `check.sh`).
3. 28 Dec: choose the brain model. Then CR-15 training starts for real.
4. Before 1 Jan (review gate): device tests T1–T9 on the TV and iPhone.
5. 15 Jan: B0 sign-off. 18 Jan: B5 and B6 go live.

## Session rules (the owner's)
Begin with «السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللهِ وَبَرَكَاتُهُ». Reply in Fusha with full tashkeel. Use PMBOK 8. Human first: design before code. New features are CRs. When the owner writes "Claude", ask clarifying questions first.
