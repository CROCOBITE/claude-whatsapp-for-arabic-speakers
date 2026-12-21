# Human first: drafts and owner approval

With `dmPolicy: "assistant"` the assistant runs on **your own WhatsApp number**
and nothing it writes reaches a contact until you approve it.

## How it works

1. The agent calls `draft_reply` with the chat and the proposed text.
2. The draft is stored in `messages.db` (table `drafts`) with a short code,
   for example `d4k2`, and you get a prompt **in your chat with yourself**
   ("Message yourself"), and on any second owner number in `ownerJids`.
3. You decide:

| You do | Result |
| --- | --- |
| 👍 (or ✅) on the prompt | the draft is sent |
| 👎 (or ❌) on the prompt | rejected, nothing sent |
| `نعم d4k2` / `yes d4k2` | sent (a code that is not a draft is ignored) |
| `لا d4k2` / `no d4k2` | rejected |
| `تعديل d4k2: your text` / `edit d4k2: …` | **your** text is sent instead |
| `نص d4k2` / `صوت d4k2` / `كلاهما d4k2` | this time only: text, Salma's voice note, or both |
| `صوت دائما d4k2` (also `نص دائما`, `كلاهما دائما`) | sent that way, **and remembered** for this person |

The command must be the whole message. A sentence that only contains
`نعم d4k2`, or a pasted copy of the prompt, does not count.

4. You get a short confirmation (`✅ أُرْسِلَتِ المُسَوَّدَةُ d4k2`), or the
   reason nothing happened (unknown code, expired, already decided).

### How each person is answered (the secretary)

Every person has a reply mode: text, voice, both, or ask.

1. Their own mode, if you saved one (`… دائما CODE`, or
   `طريقة الرد +20…: صوت`).
2. Else the mode of their WhatsApp list (`قائمة العائلة: صوت`; `القوائم` shows
   your lists). If their lists disagree, you are asked.
3. Else ask: the first prompt for that person asks how to answer them from now
   on, and 👍 sends text this time.

With a saved mode, 👍 sends that way and the prompt says which. Lists arrive
from WhatsApp's own sync; if `القوائم` shows none on your number, the
per-person modes still work.

### Voice replies

Voice approves the draft and sends it as a WhatsApp voice note: Salma
(the free Edge voice, orator style) reads exactly the approved text — the
better its tashkeel, the better she reads. If the voice cannot be made (no
`ffmpeg`, the Edge service is down), **nothing is sent** and you are told; it
never falls back to text by itself. When the contact's own message was a voice
note, the prompt says so (🎤) and suggests `صوت`.

Voice notes you receive are turned into text only when transcription is on
(`/whatsapp:configure audio ar`, local Whisper, nothing leaves the computer).
The text is then treated like any message (importance, answer base, drafts,
TV with 🎤).

Drafts you do not answer expire after `draftTtlHours` (config.json, default
24) and are **never** sent. `list_drafts` shows every draft and its status.

## Why the assistant cannot approve itself

You and the assistant share one account, so every message in your self-chat
is `fromMe`. The assistant therefore chooses the id of **every** message it
sends and records it (in memory and in `assistant_sent_ids`) before sending.
A message in your self-chat whose id it never chose was typed by you. Its own
prompts and confirmations can never count as a decision.

Your other self-chat messages are not read by the agent and go nowhere.
Decisions older than 15 minutes (history replays after a reconnect) are ignored.

## What is enforced in code

- In assistant mode the send wrapper refuses **any** message to a contact or
  group unless its id was issued for an approved draft or an approved Q&A entry. This covers `reply`,
  reactions (including `ackReaction`), edits, forwards and every `send_*`
  tool, not only `reply`.
- `reply` refuses with a pointer to `draft_reply`; messages to your own
  numbers stay open (that is how prompts reach you).
- A draft leaves `pending` once, atomically: the first decision wins, an
  expired draft cannot be approved, and an approved draft is sent at most once,
  with the approver recorded (`decided_by`).
- A second owner number decides from its own DM with your account; it is let
  through the gate in assistant mode even if it is not allowlisted.

## Second number

Add it as an owner (`/whatsapp:access set-owner <jid>`; it must be allowlisted first, see
[access.md](access.md)). It receives the same prompts and can approve the same way.

## See also

- Importance, digest, spam and the brain switch: [assistant-brain.md](assistant-brain.md).

## Limits

- Answers you approved once in the Q&A base are the one exception, sent
  without a new approval under strict rules: see [qa-base.md](qa-base.md).
- Drafts are text only (max 4000 characters).
- Not yet tested on a live account; the rules are covered by `tests/drafts.test.ts`.
