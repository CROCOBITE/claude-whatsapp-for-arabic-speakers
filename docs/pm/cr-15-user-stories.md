# CR-15 · User stories and acceptance criteria · قِصَصُ المُسْتَخْدِمِ

*From the owner's real use case (23–24 Dec 2026). Only patterns are written here: no names, numbers, companies or quotes from the real chats. This repository is public. The anonymized use case stays on the owner's PC.*

**The pattern (an anonymized summary):**
- Over two days the head of department set 8 tasks; 6 had no deadline.
- Most tasks came in the team group, often addressed to two people at once.
- Several pointed at "this / these" (a link, an image, a document) without naming it.
- When no answer came within 6–22 minutes, he followed up with «؟؟؟؟».

## Personas
- **Owner:** a team member who receives the tasks. He wants to understand a task before starting, without sending dozens of messages.
- **Head of department (HOD):** busy, writes in short Egyptian Arabic messages, expects a quick sign of life.
- **Colleague:** in the same group; receives some of the same tasks.

## Stories

### US-15.1 · One set of questions, not many
As the owner, I want the HOD's scattered messages gathered into one task card, and the missing points asked in **one** polite message, so that I ask once and get what I need.
- Given several messages from the HOD within a few minutes, when he has been quiet for 3 minutes, then Salma proposes one message with **at most 5** numbered questions, the most important first.
- The card holds only what he actually said. Salma never guesses a deadline or a format.
- The message uses his language and register, and never comments on how he writes.

### US-15.2 · Tasks in the team group
As the owner, I want Salma to watch the team group, and treat as mine only the HOD's messages meant for me, so that my colleague's tasks are not mixed with mine.
- A group message counts when its sender assigns tasks and it mentions me, or mentions nobody.
- A message that mentions only my colleague is ignored. My own messages are never treated as tasks.
- When several people are named and the work is not split, the first question asks what my part is.

### US-15.3 · A quick sign of life
As the HOD, I want a short "on it" reply as soon as I send a task, so that I do not need to chase with «؟؟؟؟».
- When a new burst starts, Salma proposes at once: «حاضر يا [لقب] ✅ بشوفها وهرجع لحضرتك حالًا».
- It is proposed once per burst, and it is a draft during training.
- `tasks.ack: false` turns it off.

### US-15.4 · "This" and "these"
As the owner, I want "كمل على ده" and "دول" understood from what came just before, so that I work on the right item.
- Salma gives the model the 25 messages before the burst as context.
- When one item fits, the card names it. When two or more fit, the **first** question asks which one, naming the candidates.

### US-15.5 · Confirm back
As the owner, I want to restate the task before I start, so that a misunderstanding is caught in one message.
- When the card is complete, Salma proposes «فهمت إن المطلوب … بحلول …». It is a draft during training.
- His reply with nothing new marks the task as confirmed, and I am told.

### US-15.6 · End-of-day picture
As the owner, I want a summary of open tasks at the end of the day, so that nothing is forgotten.
- At `summaryHour` (default 18:00 local), Salma sends me the open tasks, what each one lacks, and how many have no deadline.
- It is sent only to me, never to the HOD.

### US-15.7 · Training per person, and asking about new people
As the owner, I want each new person who assigns me tasks to get his own training, and I want to be asked about anyone new in a watched chat, so that Salma learns each person's way of writing.
- When someone new writes in a watched chat, Salma asks me once: «مهام من N» (yes), «مهام تجاهل N» (no), «مهام لقب N: يا باشمهندس» (how to address him).
- Each person has his own 10 training days and his own count of approvals. Automatic sending opens for a person only when his own training is complete, and only after «مهام تلقائي».

### US-15.8 · A better way of assigning (once)
As the owner, I want to suggest politely a simple format for assigning tasks, so that future tasks arrive clear.
- «مهام نموذج» proposes the template once: what, purpose, form, deadline, whom to ask. It goes out only after my approval.

## Standing rule: learn from every new user · قَاعِدَةٌ دَائِمَةٌ
For each new user of Salma (this project is a waqf, open to others), and for each new person added to the task clarifier:
1. Ask for **one real use case**, anonymized on the user's own PC: the Cowork handoff replaces names, numbers, companies and links, and the user reviews the result.
2. Turn its **patterns** into stories and acceptance criteria here. The case itself is never committed.
3. Add an **invented** test that reproduces the pattern.
4. Start a 10-day training period for that person before any automatic sending.

لِكُلِّ مُسْتَخْدِمٍ جَدِيدٍ: نَطْلُبُ حَالَةً حَقِيقِيَّةً مُجَهَّلَةً عَلَى حَاسُوبِهِ، فَنَكْتُبُ أَنْمَاطَهَا قِصَصًا، وَنَخْتَبِرُهَا بِمِثَالٍ مُخْتَرَعٍ، وَلَا تُرْفَعُ الحَالَةُ نَفْسُهَا أَبَدًا.
