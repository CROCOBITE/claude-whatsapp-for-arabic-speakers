# Handoff for Cowork: today's task messages (use case for CR-15)

**From:** Claude Code (Salma project)
**To:** Cowork, on the owner's home PC

## Goal
Make an anonymized copy of **today's** messages in **one** WhatsApp chat: the owner's head of department. Claude Code will use it to design CR-15, which turns unclear tasks into clear questions.

## Rules (all must hold)
- **Read only. Send nothing.** Do not reply, react, mark as read or forward anything.
- Use only Salma's own archive on this PC, through the control panel archive page at `http://127.0.0.1:8790/archive` or Salma's tools. Do not open WhatsApp Web.
- Do not use Azure DevOps, company systems or company skills.
- Do not upload the file anywhere: no GitHub, no cloud drive. Save it on this PC only.

## Steps
1. Ask the owner which chat belongs to the head of department. Do not guess.
2. Take every message in that chat from today (local time), both his and the owner's, in order.
3. Write one Markdown file at `Desktop\salma-cr15-usecase.md`. For each message, one line:
   `HH:MM · HOD|ME · type (text/voice/image/file) · text`
   - For a voice note, use Salma's transcription if one exists; otherwise write `[voice, N s]`.
   - For an image or file, write the type and the file name only.
4. **Anonymize before saving:**
   - his name → `HOD`; the owner's name → `ME`; any other person → `P1`, `P2`, …;
   - every phone number, email and link → `[number]`, `[email]`, `[link]`;
   - company, client, project and hospital names → `[COMPANY]`, `[CLIENT1]`, `[PROJECT1]`, …;
   - amounts and IDs → `[amount]`, `[id]`.
5. At the end of the file, add a short section **Observations**: how many messages, how many separate tasks you think there are, and for each task what was missing (deadline? deliverable? format? priority? purpose?).
6. Show the owner the file. He removes anything still confidential, then pastes it to Claude Code himself.

## Report back to the owner
- The file path, the number of messages, the number of tasks found.
- Confirm that nothing was sent and nothing was uploaded.
