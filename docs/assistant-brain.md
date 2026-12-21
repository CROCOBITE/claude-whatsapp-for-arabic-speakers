# Assistant: importance, digest, spam, the brain switch, Fusha replies

Everything here applies in assistant mode (`dmPolicy: "assistant"`), on top of
[human first](human-first.md) and the [Q&A base](qa-base.md).

## What is important

Every message from a non-owner direct chat gets a level:

| Level | When | What you get |
| --- | --- | --- |
| 🚨 urgent | the sender is on your VIP list, **or** the text has words like عاجل، ضروري، مستشفى، إسعاف، حادث، urgent, **or** 4+ messages in 10 minutes, **or** the model judges it urgent (daemon) | an alert in your self-chat right away |
| 🔸 / • | everything else | a digest every 3 hours |

Commands (in your self-chat, or from a second owner number):

| You write | Result |
| --- | --- |
| `مهم 2010…` / `vip 2010…` | add to VIPs |
| `عادي 2010…` / `unvip 2010…` | remove from VIPs |
| `الملخص` / `digest` | send the digest now |

`digestHours` in config.json sets the interval (default 3, `0` turns it off).

## Spam

Only **you** decide. The model may suggest it ("🚫 يبدو أن هذا مزعج …").

| You write | Result |
| --- | --- |
| `مزعج +91 98765 43210` / `spam …` | sends the firm Hindi message below, then blocks the number |
| `فك 919876543210` / `unspam …` | unblocks it |

The message (no threats, nothing untrue):

> कृपया इस नंबर पर दोबारा संदेश न भेजें। यह नंबर अनचाहे संदेश स्वीकार नहीं करता, और आपका नंबर ब्लॉक कर दिया गया है।
>
> "Please do not message this number again. This number does not accept unwanted messages, and your number has been blocked."

In assistant mode the agent's `block_contact` tool refuses; your own numbers
can never be marked.

## The brain switch (daemon mode)

### Claude Code as the brain (no API key)

With Claude Code attached, Claude is the brain, on your Claude subscription:
no key and nothing extra to pay. To spend the least of your limits, start it
with the small model:

```sh
claude --model haiku --dangerously-load-development-channels plugin:whatsapp@claude-whatsapp
```

Haiku handles ordinary messages. For an urgent, long or delicate message the
plugin's instructions tell it to write that one draft with an Opus helper
(the Agent tool with model "opus"). Every draft still waits for your 👍.

### The daemon's own brain

With Claude Code attached, Claude is the brain. When the
[daemon](operations.md) runs alone, the server asks the model you choose:

```json
{ "brain": { "provider": "claude" }, "ownerName": "اسمك" }
```

| provider | key (environment variable) | default model |
| --- | --- | --- |
| `claude` (default) | `ANTHROPIC_API_KEY` | `claude-opus-5-5` (official SDK, optional dependency) |
| `gemini` | `GEMINI_API_KEY` | `gemini-2.5-flash` |
| `deepseek` | `DEEPSEEK_API_KEY` | `deepseek-chat` |
| `openai` | `OPENAI_API_KEY` | `gpt-4.1-mini` |

Set `"model"` to use another model of that provider; check the provider's
current model names, as they change. Calls cost money on your own account.

**What history the model sees** (`"historyScope"`):

- `"chat"` (default): the last 10 messages of the same chat.
- `"all"`: also up to 8 related messages from your other chats and groups,
  found by the words of the new message. They are private context: the
  prompt forbids quoting them in a draft, and every draft still waits for
  your 👍. This sends more of your messages to the model provider on each
  call. The Windows installer sets `"all"` once; change it in `config.json`.

```json
{ "brain": { "provider": "claude", "historyScope": "all" } }
```

The model gets **no tools**. It answers with one JSON decision, and the server
carries it out through the guarded paths only:

- `qa` / `clarify` → an approved entry, through `send_qa_answer`'s rules;
- `draft` → a draft you approve;
- `spam` → a suggestion to you;
- `none` → nothing (the message is still in the digest).

An entry id that was not offered, malformed output, a refusal or an API error
all become `none`. Messages are handled one at a time.

## Fusha replies

Drafts (from Claude or the chosen model) are written in Classical Arabic with
complete tashkeel, unless the sender wrote in another language. If an Arabic
draft has little tashkeel (under 0.5 marks per letter), its prompt carries
`⚠️ تَشْكِيلٌ نَاقِصٌ` so you can fix it with `تعديل CODE: …`.
`"fushaCheck": false` turns the warning off.

Covered by `tests/assistant.test.ts`. Not yet tested on a live account or
with real API keys (this environment cannot reach the model APIs).
