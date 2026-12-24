# Task clarifier · مُوَضِّحُ المَهَامِّ (CR-15)

**For:** tasks that arrive on WhatsApp as many short, unclear messages. Salma waits until the sender stops writing, turns the messages into one **task card**, and proposes **one** polite message with up to 5 questions. When the questions are answered, she proposes a short "I understood that … by …" for the sender to confirm.

لِلْمَهَامِّ الَّتِي تَصِلُ رَسَائِلَ قَصِيرَةً مُتَفَرِّقَةً: تَنْتَظِرُ سَلْمَى حَتَّى يَفْرُغَ المُرْسِلُ، فَتَصْنَعُ بِطَاقَةَ مُهِمَّةٍ، وَتَقْتَرِحُ رِسَالَةً وَاحِدَةً مُؤَدَّبَةً فِيهَا أَسْئِلَةٌ مُرَقَّمَةٌ، ثُمَّ تَأْكِيدًا لِلْفَهْمِ.

## Turn it on
Add the watched chat to `config.json`. Usually there is one: the head of department.
```json
"tasks": {
  "contacts": ["20XXXXXXXXXX@s.whatsapp.net"],
  "quietMinutes": 3,
  "dailyCap": 6,
  "quietHours": [22, 7]
}
```
- `contacts` takes a direct chat or a **group**. In a group, only messages from people who assign tasks count, and only when they mention you or mention nobody. Those people come from `from` (a list of JIDs), or from your answer when Salma asks about someone new (below). Leave the group unconfigured in access settings, so that it stays read-only for everything else.
- In a group, the approved instant reply and the questions go **to the group** (owner's decision, 24 Dec), where the task was written.
- `ack` (default on) proposes «حاضر يا [لقب] ✅ بشوفها وهرجع لحضرتك حالًا» as soon as a burst starts.
- `summaryHour` (default 18; -1 turns it off) sends **you** a list of open tasks and what they lack.
- The task clarifier needs a model, the same `brain` setting and key the assistant already uses.
- Messages from this chat go to the task clarifier and not to the general reply brain. Urgent alerts and the screen work as before.

## The task card
| Field | Arabic |
|---|---|
| what | المَطْلُوبُ |
| why | الغَرَضُ |
| deliverable | النَّاتِجُ |
| format | الشَّكْلُ |
| deadline | المَوْعِدُ |
| priority | الأَوْلَوِيَّةُ |
| inputs | المَصَادِرُ |
| ask_whom | مَنْ أَسْأَلُ |
| done_when | مَتَى تَنْتَهِي |

Salma also gives the model the 25 messages before the burst, so that «ده» and «دول» point at the right document, link or image. When two items fit, the first question asks which one.

The model fills a field only with what the sender actually said, and never guesses. Empty fields become the questions, most important first. The message is written in the sender's own language and register (Egyptian Arabic, Fusha or English). It is respectful, and never comments on how he writes.

## Training first: 10 days
- Every message is a **draft** in your chat with Salma. The draft shows the task card and "training day N of 10".
- Approve it as usual (👍 or «نعم CODE»), or correct it with «تعديل CODE: نَصُّكَ».
- Salma keeps what you actually sent and uses your recent corrections as examples for the next drafts.
- **Automatic sending** waits until all of these hold:
  - 10 days have passed since the first task draft;
  - you have approved at least 10 drafts;
  - you send «مهام تلقائي».
- Even then it is limited to this chat, to `dailyCap` messages a day, and never sends during `quietHours`. Each automatic message is reported to you. «مهام توقف» turns it off at once.

## Commands (in your chat with Salma)
| Command | What it does |
|---|---|
| «المهام» | Status: the watched chat, training progress and the last 5 tasks |
| «مهام نموذج» | Proposes, once, a polite message suggesting a simple way to assign tasks (what, purpose, form, deadline, whom to ask). You approve or edit it first. |
| «مهام تلقائي» | Turns on automatic sending, only after training |
| «مهام توقف» | Back to drafts only |
| «مهام من N» | Person N assigns you tasks: his messages count, and his own 10-day training starts |
| «مهام تجاهل N» | Person N's messages are never tasks |
| «مهام لقب N: يا باشمهندس» | How Salma addresses person N |

When someone new writes in a watched chat, Salma asks you once, with his number N.

Each person has his own training: 10 days and 10 approvals before automatic sending can apply to him.

## Privacy
- Task cards and drafts stay in Salma's database on your PC.
- This repository is public: never put a real message from work in it. The tests use an invented example.
- Check that your company allows an assistant to handle work messages.

User stories and acceptance criteria: [pm/cr-15-user-stories.md](pm/cr-15-user-stories.md).
