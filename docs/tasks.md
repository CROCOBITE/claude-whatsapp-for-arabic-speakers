# Task clarifier · مُوَضِّحُ المَهَامِّ (CR-15)

**For:** tasks that arrive on WhatsApp as many short, unclear messages. Salma waits until the sender stops writing, turns the messages into one **task card**, and proposes **one** polite message with up to 5 questions. When the questions are answered, she proposes a short "I understood that … by …" for the sender to confirm.

لِلْمَهَامِّ الَّتِي تَصِلُ رَسَائِلَ قَصِيرَةً مُتَفَرِّقَةً: تَنْتَظِرُ سَلْمَى حَتَّى يَفْرُغَ المُرْسِلُ، فَتَصْنَعُ بِطَاقَةَ مُهِمَّةٍ، وَتَقْتَرِحُ رِسَالَةً وَاحِدَةً مُؤَدَّبَةً فِيهَا أَسْئِلَةٌ مُرَقَّمَةٌ، ثُمَّ تَأْكِيدًا لِلْفَهْمِ.

## Turn it on
Add the watched chat to `config.json`. Usually there is one: the head of department.
```json
"tasks": {
  "contacts": ["20XXXXXXXXXX@s.whatsapp.net"],
  "quietMinutes": 10,
  "dailyCap": 6,
  "quietHours": [22, 7]
}
```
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

## Privacy
- Task cards and drafts stay in Salma's database on your PC.
- This repository is public: never put a real message from work in it. The tests use an invented example.
- Check that your company allows an assistant to handle work messages.
