# Project Plan — the WhatsApp Assistant: it reads, asks your permission, then replies

> English translation of the Arabic plan ([plan.ar.html](plan.ar.html)), dated 19 December 2026, written after the research phase and before any code. If the two differ, the Arabic original is the reference. What happened after that date is in [status.md](status.md).

We build on your existing GitHub project an assistant that reads your messages, writes the reply in diacritised Classical Arabic, and sends it only with your approval. A TV screen shows messages and replies moment by moment.

Most of it was already in your project: reading messages, replying, and transcribing voice notes. Missing were the display screen, the Q&A knowledge base, importance rules, and the improved Salma voice.

![TV screen mock-up](../img/main.png)

*Illustration of the screen for a Samsung or Android TV; names and numbers are examples.*

## Research results: build on your project, and solve four obstacles first

Haiku found 49 projects, Sonnet examined them, and Opus checked them against your code and conditions. Conclusion: no external project deserves to be ported whole; most parts are built on your project. Full notes: [research/](research/).

**Obstacles**
1. **Messages from strangers are dropped.** The project discards messages from anyone not on the allowlist before saving them, and sends them a pairing code automatically. → New "assistant" mode: saves and sorts every message, replies only with your permission.
2. **It stops when Claude Code closes.** The TV and the server need to run all the time. → A standalone run mode.
3. **Approval from the same number.** The project rejects a 👍 from the number the assistant runs on, because it cannot tell your message from the assistant's. → A way to tell them apart (see the end of this page).
4. **Arabic search does not work.** Searching the database, «كتب» did not match «كَتَبَ», nor «طالب» «الطالب». → A search column without diacritics and without the article «ال».

**Adopted (licences allow it):** `msedge-tts` for Salma's voice, `@elevenlabs/elevenlabs-js` for ElevenLabs, `ai` with the Claude, Gemini, DeepSeek and ChatGPT providers to switch between them, `libphonenumber-js` to know a number's country. Already in your project: blocking, and `ffmpeg`.

**Rejected (licence does not allow it):** Mishkal and Barq — their licences do not allow copying the code, and running them separately adds a second language for little gain. Sibawayh is not distributed with the project.

## What we build: five connected parts

| Part | Role |
|---|---|
| WhatsApp | Your current number, linked to your existing project. |
| Engine | Your project's code: receives messages, sends replies, keeps the history. |
| Brain | Claude, Gemini, DeepSeek or ChatGPT: sorts the message and writes the reply. |
| Answer base | Questions and answers you write, and it answers only from them. |
| Screens | A web page that works on Samsung, Android and the computer. |

**Why a web page for the TV?** Samsung TVs run Tizen, not Android. A web page works in the browser of both, at 1920×1080 on the 52-inch and 30-inch screens, with no separate apps.

**Runs wherever you like.** The code is on GitHub, so you pull it on your computer or any server; the brain switches between four models with one setting.

## The rules: human first

- **No reply without 👍.** The assistant writes a suggested reply and sends it to you; when you put 👍 it is sent. The project already had this mechanism for permission requests, so we build on it.
- **It asks the sender before answering.** If details are missing it asks the sender, then answers from the Q&A base only. If the answer is not there it does not invent one; it escalates to you.
- **How it knows what matters.** Three layers: a list of people you choose, whose messages always reach you; then keywords you set such as "contract", "money", "urgent"; then the AI's judgement. When in doubt it counts the message as important and escalates.
- **Spam: firm, with no invented threats.** If you mark a number as spam, it replies in Hindi, firmly: stop the messages, or I will report and block you. Then it is reported and blocked. Police and courts are not mentioned: that is a threat that will not be carried out, and it could get your number reported.
- **Language: always diacritised Classical Arabic,** with full grammatical diacritics, as an Arabic teacher writes, following your Salma skill rules. Except spam, which gets Hindi.

## Salma's voice: more accurate pronunciation, broadcast sound

We improve your skill first, then use it for voice replies. Honestly, what can and cannot be done:

- **What we can do.** Simulate some tajweed rules by splitting sentences, adding pauses, and lengthening vowels by adjusting the rate. The free voice does not accept finer commands; the official Azure Speech service may, with a paid key. Then process the sound into a stereo broadcast voice (two methods were tried and both worked). Stereo is heard on the TV; WhatsApp voice notes are mono.
- **What we cannot do.** Salma was not trained on recitation, so it will not reach a skilled reciter. Some rules such as qalqala and ikhfa cannot be controlled precisely. Improvement is measured by your ear, on samples before and after.

## Task weights: voice and sorting are the heaviest

Effort estimated by Opus out of 100; risk of 40 or more is flagged. In execution order, with the best-suited model:

| Task | Model |
|---|---|
| Upgrade Node and install the WhatsApp library | Haiku |
| Standalone always-on run mode | Opus |
| "Assistant" mode for messages from strangers | Opus |
| Approval from your chat with yourself | Opus |
| Reply drafts and approval with 👍 | Opus |
| Q&A base and asking on your behalf | Opus |
| Importance with a stated reason | Sonnet |
| Spam handling | Haiku |
| Switching the brain between four models | Sonnet |
| Replies in diacritised Classical Arabic | Opus |
| TV screen | Sonnet |
| Salma's voice, tajweed and broadcast sound | Opus |
| CarPlay through Siri | Haiku |
| Documentation, tests and release | Sonnet |

Highest risks: the voice (65/100) and the quality of the Arabic (60), because grammar cannot be guaranteed automatically, so your approval is the final check.

## Phases, with your approval after each

1. **Research:** done, praise be to Allah; results above.
2. **Foundation, then rules:** always-on runtime, assistant mode, then 👍 approval, the answer base, importance, spam and diacritics.
3. **TV screen:** a mock-up you see first, then built on your screens.
4. **Salma's voice:** samples before and after, judged by your ear.
5. **Running:** code on GitHub, with run steps for computer and server.

### Plan update — 25 December 2026 (CrocoBite LLC)

| Phase | State | Date |
|---|---|---|
| 1. Research | ✅ done | 19 Dec |
| 2. Foundation and rules | ✅ done: daemon, drafts, Q&A base, brain, importance, spam, tashkeel | 19–20 Dec |
| 3. TV screen | ✅ done: TV, phone, groups, mind map, archive tab (CR-06…09, CR-14) | 21–23 Dec |
| 4. Salma's voice | ✅ done; heard on the TV (CR-07) | 21–22 Dec |
| 5. Running | ✅ Windows installer and panel; releases 1.24.0 → **1.26.1**: easy panel (CR-18), dark/light and read-aloud (CR-19), swipe app for every device (CR-20), two security reviews | 21–25 Dec |
| 6. Device tests T1–T9 on the real TV and iPhone | 🔶 in progress (Cowork installed 1.24.1) | to 31 Dec |
| Review gate | ⏳ | **1 Jan 2027** |
| B0 sign-off | ⏳ | **15 Jan 2027** |
| B5 deploy (VPS, tunnel, HTTPS) | ⏳ scripts ready | **Sun 27 Dec** |
| B5 and B6 go-live | ⏳ | **18 Jan 2027** |

Critical path and dates: [critical-path.md](critical-path.md). Scrum board: [board.md](board.md). Security review: [../security-review-2026-12-25.md](../security-review-2026-12-25.md). Working agreements from the 24 Dec retrospective: [NEXT-SESSION.md](NEXT-SESSION.md).

## The model team: each by its cost

- **Haiku — the scout** (cheapest, fastest): scans GitHub for open-source projects — message display screens, spam classifiers, diacritisation and tajweed tools — and writes a short list.
- **Sonnet — the collector** (middle): reads the candidates, checks licence and activity, and gathers useful skills and code into one file.
- **Opus — the reviewer** (most precise, most expensive): checks everything gathered against your conditions one by one, rejects what does not fit, and writes the decision with its reason.

## Risks: the biggest is a ban on your number

- **Number ban.** The project connects to WhatsApp with an unofficial library, Baileys. Many automated replies can get the number banned. 👍 approval and paced replies reduce the risk but do not remove it. Test on a second number first.
- **Apple CarPlay.** Apple allows a messaging app in the car only with special permission. The available alternative: suggested replies arrive in WhatsApp itself, Siri reads them to you, and you approve by voice. See [siri-carplay.md](../siri-carplay.md).
- **Privacy.** The TV shows your messages to everyone in the room, so it has an access key and a button that hides message text. See [tv.md](../tv.md).
- **WhatsApp in the cloud session** failed to connect, so live tests happen on your device or server.

## Your five decisions

1. **One number:** the assistant runs on your own number and messages you in your chat with yourself, where you approve. A second number is a fallback option.
2. **Answer-base answers:** you approve each answer once; it is saved in the database and then sent without fresh permission.
3. **Spam:** a firm message in Hindi with no threats, then a block.
4. **Voice:** the free voice, or ElevenLabs, chosen in the settings.
5. **Brain:** on your computer first, Claude by default, switchable to Gemini, DeepSeek or ChatGPT.

**How does one number work safely?** The project used to ignore every message leaving your number and reject approvals from it, because your messages and the assistant's leave from the same number. The fix: the assistant records the ID of every message it sends, so anything in your self-chat it did not send is from you. This is tested carefully, because it is the whole safety door. See [human-first.md](../human-first.md).

*Plan dated 19 December 2026, after phase one and before any code was written.*
