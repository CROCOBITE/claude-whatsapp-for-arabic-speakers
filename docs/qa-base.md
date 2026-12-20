# Approved answers (Q&A base)

The one exception to [human first](human-first.md): an answer you approve
**once** can be sent again without asking you, under strict rules.

## Filling the base (only you can)

Write in your chat with yourself (or from a second owner number):

| You write | Result |
| --- | --- |
| `جواب: س: ما مواعيد العمل؟ ج: من التاسعة إلى الخامسة` | saved for everyone |
| `جواب خاص: س: … ج: …` | saved for **contacts only** |
| `استيضاح: السلام عليكم، ما موضوع رسالتك بالتفصيل؟` | saved as a clarifying question |
| `احفظ d4k2` / `احفظ خاص d4k2` | a draft you already sent becomes an answer (its question is the message it replied to) |
| `أوقف 12` / `فعل 12` | stop / resume entry #12 |
| `الأجوبة` | list all entries |

Keywords work with or without tashkeel; English forms also work
(`answer: q: … a: …`, `clarify: …`, `save d4k2`, `stop 12`, `resume 12`, `answers`).

The agent can also **propose** an entry (`propose_qa`). You get it with a code;
👍 or `نعم CODE` saves it, `تعديل CODE: …` saves your wording, 👎 or `لا CODE`
drops it. Until you approve, it cannot be sent.

## Sending without a new approval

The agent calls `search_qa`, then `send_qa_answer` with the entry number.
The server sends **your stored text exactly**; the agent cannot change it.
It refuses unless:

- the entry is active (not stopped);
- the chat is a direct chat (never a group);
- the person wrote in the last 24 hours;
- a "contacts only" entry goes to a contact (allowlist or owner);
- the same entry has not gone to this person in the last 24 hours
  (clarifying questions: one per person per day, whichever template).

After every send you get a notice: `📤 أُرْسِلَ الجَوَابُ #12 إِلَى … لِإِيقَافِهِ: أوقف 12`.

## The loop

1. An approved answer fits → `send_qa_answer`.
2. Not enough detail → an approved clarifying question → `send_qa_answer`.
3. Otherwise → `draft_reply`, and you decide.

## Unknown senders

In assistant mode, messages from people who are not contacts are still
held (indexed with `meta.held = "true"`), and the agent now also gets them
with `meta.stranger = "true"` so it can follow the loop above. The send guard
lets nothing else out. At most 5 such turns per sender per hour; set
`"strangerTurns": false` in config.json to keep them held without an agent turn.

Stored in `messages.db`: `qa_entries`, `qa_sends`, `qa_proposals`, `qa_prompts`.
Rules are covered by `tests/qa.test.ts`; not yet tested on a live account.
