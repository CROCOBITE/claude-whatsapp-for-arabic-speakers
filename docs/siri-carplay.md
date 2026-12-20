# Siri and CarPlay

In the car the assistant is used through Siri only (no screen use while
driving). Nothing here changes the rule: a reply goes out only after **you**
approve it.

## 1. Hear the messages

On the iPhone:

1. Settings → Notifications → **Announce Notifications** → on.
2. In the same screen: **CarPlay** → on.
3. Settings → Notifications → WhatsApp: allow notifications, and make sure
   WhatsApp appears under Announce Notifications.

Siri then reads new WhatsApp messages aloud in the car, including the
assistant's approval prompts and urgent alerts in your self-chat.

To verify on your phone (not tested here): whether Siri reads Arabic messages
in the voice/language you set (Settings → Siri → Language), and whether it
announces messages from your own self-chat.

## 2. Approve by voice

Say: *"Hey Siri, send a WhatsApp message to <your own name>"*, then dictate the
command, e.g. «نعم d4k2» or «صوت دائما d4k2».

Known limits, to check on your phone:

- Siri must find **your own contact** in WhatsApp. If it cannot send to your
  self-chat, use the second number (it is also an approver).
- The code is four Latin letters and digits (no 0, o, 1, l, i). Dictating
  Latin letters in Arabic dictation is error-prone; if Siri writes the code
  wrong, the command is simply ignored (an unknown code never sends anything).
- Siri cannot put 👍 on a message. A reaction approval needs the screen: do it
  after the drive.

## 3. Safest habit

In the car: **listen only**. Approve when parked. Drafts wait
`draftTtlHours` (default 24 h) and are never sent unanswered.

## Possible later improvement (not built)

A short spoken approval for the **latest** prompt only (e.g. «نعم» alone within
two minutes) would make Siri approval easy, but it weakens the one-code-per-
draft safety. It needs your decision before it is built.
