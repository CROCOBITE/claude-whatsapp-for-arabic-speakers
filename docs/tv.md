# TV screen

> On a phone? Step-by-step guide: [phone.md](phone.md)

A read-only page for the TVs at home (Samsung Tizen and Android TV, 52" and
30", Full HD). It shows what the assistant sees and what waits for your
approval. It **cannot** send, approve, reject or block anything — those stay on
your phone (human first).

## Turn it on

In `config.json` (next to `access.json`):

```json
{ "tv": { "port": 8787, "timeZone": "Africa/Cairo" } }
```

Restart the plugin (or the daemon). The log prints the link once:

```
whatsapp channel: TV screen at http://192.168.1.20:8787/tv/?k=…
```

Open that link in the TV's web browser (Samsung: *Internet*; Android TV: any
browser) and bookmark it. The secret key after `k=` is kept in `tv-token` next
to `config.json`; delete that file and restart to make a new one (old links
stop working).

### The short address (no keyboard needed)

Typing a long link with a TV remote is hard, so there is a short way:

1. On the TV, open just the computer's address, e.g. **`http://192.168.1.20`**
   (or `http://192.168.1.20:8787` when port 80 is taken; the Windows control
   panel shows the right one).
2. Type the **six-digit PIN** shown in the control panel (also in `tv-pin`
   next to `config.json`) with the remote's number keys, or with the arrows
   and OK on the on-screen keypad.
3. The TV keeps a cookie for a year and opens the screen straight away after
   that. Bookmark the short address.

Five wrong PINs in ten minutes lock the PIN for ten minutes (the full link and
linked TVs keep working). Delete `tv-pin` and restart for a new PIN; delete
`tv-token` too to unlink every TV. Set `"tv": { "shortPort": false }` to skip
port 80.

- `&big=1` at the end of the link: larger text, for the 30" screen.
- `host` (default `0.0.0.0`): set `"127.0.0.1"` to keep it on this computer only.
- Ports below 1024 are refused.

## What it shows

| Area | Content |
| --- | --- |
| Top | Clock, Hijri date, connection state |
| Right | The last 8 messages, coloured by importance (red urgent, gold notable), each with what happened to it |
| Centre | The oldest draft that waits for you, with its code and the three replies you can send («نعم CODE», «لا CODE», «تعديل CODE: …») |
| Left | Today's counts and the last replies sent |
| Bottom | The latest message (or what Salma is reading) and the privacy state |
| Urgent | A full-screen alert for one minute when an urgent message arrives |

Phone numbers are always shortened (`20100•••567`). Everything is kept in
memory only; a restart starts the screen empty.

## Salma speaks new messages

The TV says every new **direct** message in Salma's voice: «رِسَالَةٌ جَدِيدَةٌ مِنْ أحمد. …»
and reads the text (urgent ones start with «رِسَالَةٌ عَاجِلَةٌ»). Groups are
never spoken. In privacy mode she says the name only. An unsaved number is
said as «رَقْمٍ غَيْرِ مَحْفُوظٍ», and links are not read out.

TV browsers allow sound only after a key press: when the gold banner shows,
press **OK** on the remote once. Clips stay in memory for ten minutes.

```json
{ "tv": { "port": 8787, "speak": "all" } }
```

`"speak"`: `"all"` (default), `"urgent"` (urgent messages only) or `"off"`.
The voice is the same as voice replies (`"voice"` in config.json, free Edge
voice by default; it needs the internet and ffmpeg).

## On a phone instead of the TV

Open the same short address on the phone's browser (same home Wi-Fi) and type
the PIN. Turn the phone sideways. Tap the screen once: Salma's voice is on and
the screen **stays on** like a playing video (a tiny muted looping clip; the
Wake Lock API is used too where the browser offers it). Keep the phone on its
charger.

## Privacy mode

Send **خصوصية** (or `privacy`) in your self-chat to hide all message text on the
screen (names stay, shortened). Send it again to show text again.

## Security

- Every request needs the key (in the link, or the cookie a correct PIN sets); without it the server answers 403, except the PIN page.
- GET only: anything else is refused (405). The page has no buttons.
- Strict Content-Security-Policy, `no-store`, no framing.
- The page puts message text in with `textContent` only: a stranger's message
  can never become HTML on your TV.
- The key travels in the link over your home Wi-Fi (plain HTTP). Do not open
  the port on your router.

## Sections, scrolling and the mind map

The buttons at the top switch between **الآن** (now), **المجموعات** (groups), **الحالات** (status posts) and **الخريطة الذهنية** (mind map). With a remote or keyboard, left/right changes the section and up/down scrolls the list.

- Groups and status posts are for reading only. They never raise an urgent alert, reach the model or produce a draft.
- Status posts are kept in memory only, not in the archive.
- The lists hold up to 100 entries. After a restart they refill from the archive with the last 7 days, so the screen does not start empty. Older messages are in the archive page of the control panel.
- The mind map shows today's people, groups, status posters, waiting drafts and recent replies, with counts. Red means urgent.

## The archive tab (CR-14) · تَبْوِيبُ الأَرْشِيفِ

**🔒 الأَرْشِيفُ** shows the chats of the last 7 days, newest first. You can read one chat, or search Arabic or English text across all of them; Arabic search ignores tashkeel. It is for reading only: it cannot send, delete or approve anything.

- **Archive PIN:** six digits, different from the TV-link PIN, kept in `archive-pin` in the data folder (mode 600). On Windows, the control panel shows it for 30 seconds when you press «اعْرِضْهُ ٣٠ ثَانِيَةً». To get a new one, delete the file and restart the assistant.
- You type the archive PIN to open the tab, **and again for every conversation**. «رُجُوعٌ وَإِقْفَالُ المُحَادَثَةِ» clears the conversation from the screen.
- **The archive locks itself:**
  - after 2 minutes without a touch;
  - when you leave the tab;
  - when privacy mode is switched on.
- 5 wrong PINs in 15 minutes lock it for 15 minutes.
- Chat IDs never reach the screen, and phone numbers are masked.
- **Face ID:** browsers allow Face ID (passkeys) only over HTTPS on a real domain, so on `http://192.168.x.x` the PIN is used. Once B5 is live, `whatsupsalma.crocobite.com` will ask for Face ID first, then the PIN for each conversation.

يَفْتَحُ التَّبْوِيبَ رَقْمٌ سِرِّيٌّ خَاصٌّ بِالأَرْشِيفِ، ثُمَّ يُطْلَبُ مَرَّةً أُخْرَى لِكُلِّ مُحَادَثَةٍ، وَيُقْفَلُ وَحْدَهُ بَعْدَ دَقِيقَتَيْنِ.
