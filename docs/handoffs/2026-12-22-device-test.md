# Handoff: real-device tests of the Salma WhatsApp assistant (for Claude in Cowork + Claude in Chrome)

Paste everything below into a new Cowork session on the owner's Windows PC, with the Claude in Chrome extension on.

---

You are continuing a project with me (the owner). Work on **this Windows PC** with computer use and Claude in Chrome. Reply to me in Classical Arabic with full tashkeel, and begin every reply with «السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللهِ وَبَرَكَاتُهُ». Follow PMI / PMBOK 8: tell me what you will do, then do it; any new feature is a change request I approve first.

## The project

- Repo (public): https://github.com/CROCOBITE/claude-whatsapp-for-arabic-speakers, branch `main` (pull request #3 merged on 21 Dec 2026).
- A WhatsApp assistant on my own number: it reads messages, writes a reply draft in diacritised Classical Arabic (text or Salma's voice), and sends **nothing** until I approve with 👍 in my chat with myself.
- Status and the acceptance tests: `docs/pm/status.md`. Windows guide with pictures: `docs/setup.html` and `docs/windows.md`.
- Installed on this PC with `Salma-Assistant-Setup.exe`. It runs from the desktop icon **Salma Assistant**: a black console window plus a control panel at http://127.0.0.1:8790. Data folder: `%LOCALAPPDATA%\SalmaAssistant\.whatsapp` (config.json, access.json, logs\system.log, logs\daemon.log, status.json).
- My number is already linked: **T1 passed** on 21 Dec 2026.

## Rules (do not break)

1. **Never send a WhatsApp message to anyone but me** without asking me first in this chat. Do not put 👍 or approve a draft unless I tell you to for that test.
2. **The Claude API key.** Before T2, ask me one question: do I type the key myself, or may you create it in https://console.anthropic.com (signed in as me) and set it with `setx ANTHROPIC_API_KEY "…"`? If I allow you, never show, repeat, save to a file or screenshot the key, and suggest a monthly limit under Billing → Limits. Never send a key anywhere but `setx` on this PC.
3. Do not use the Azure DevOps MCP or any company (AHBS) tools or skills.
4. Do not commit my phone number, my name, keys or message contents to the public repo.
5. If WhatsApp shows any warning about the number, stop and tell me (ban risk is the top risk).

## What to do

Run the tests in `docs/pm/status.md` in order, one at a time, and after each one tell me: passed or failed, what you saw, and the log lines if it failed.

- **T0, install the new build (first).** In Chrome, open https://github.com/CROCOBITE/claude-whatsapp-for-arabic-speakers/actions/runs/50919299608 (signed in to GitHub), download the artifact "Salma-Assistant-Setup", unzip it, and run `Salma-Assistant-Setup.exe` over the old install (SmartScreen: More info, then Run anyway). Keep the defaults. The pairing stays; do not press "change number". Passes when the panel opens at http://127.0.0.1:8790 and shows Connected.
- **T1c, archive page.** In the panel, click «أَرْشِيفُ الرَّسَائِلِ» (or open http://127.0.0.1:8790/archive). Check: chats and groups are listed with names (group names can take a few minutes to sync), opening a chat shows its messages, searching an Arabic word finds it with or without tashkeel, and Export downloads an HTML file. Report counts and pass/fail only; never copy message text into the report.
- **T1d, brain reads all chats.** Open `%LOCALAPPDATA%\SalmaAssistant\.whatsapp\config.json` and confirm it has `"historyScope": "all"` under `"brain"`. Do not change other fields.
- **Artifact of chosen chats (only when the owner names them).** Ask the owner which chats to include. For each, use Export in the archive, then make one private claude.ai artifact from the exported files. Never include a chat the owner did not name, and keep it private (do not share).
- **T1b, connection check.** Read-only; it prints counts, never message text. In PowerShell:
  ```
  cd "$env:LOCALAPPDATA\Programs\SalmaAssistant\app"
  @'
  const fs=require('fs'),p=process.env.LOCALAPPDATA+'\\SalmaAssistant\\.whatsapp\\';
  const st=JSON.parse(fs.readFileSync(p+'status.json','utf8'));
  console.log('Status:',st.status,'since',new Date(st.ts).toLocaleString());
  const db=require('better-sqlite3')(p+'messages.db',{readonly:true});const q=s=>db.prepare(s).get();
  console.log('Groups:',q("select count(distinct chat_id) n from messages where chat_id like '%@g.us'").n);
  console.log('Direct chats:',q("select count(distinct chat_id) n from messages where chat_id not like '%@g.us'").n);
  console.log('Received:',q("select count(*) n from messages where direction='in'").n,' in groups:',q("select count(*) n from messages where direction='in' and chat_id like '%@g.us'").n);
  console.log('Sent:',q("select count(*) n from messages where direction='out'").n);
  const t=q("select max(ts) t from messages where direction='in'").t;console.log('Last received:',t?new Date(t<1e12?t*1000:t).toLocaleString():'none');
  '@ | & "$env:LOCALAPPDATA\Programs\SalmaAssistant\node\node.exe" -
  ```
  Passes when Status is `connected`, the counts are above zero, and Received grows after a new message arrives (run it twice). If the counts are zero, show me the last 20 lines of `logs\system.log`. Linking only syncs part of the old history, so the counts will not match the phone.
- **T2, first draft.** Check the black window is running and the panel says connected (green). Make sure I have set the Claude key (ask me; restart the assistant from the desktop icon after I do). Ask me to get a friend to send a clear question. In WhatsApp Web (https://web.whatsapp.com in Chrome, linked to my phone) open my chat with myself and confirm a diacritised draft with a code (like `d4k2`) arrived, and that the friend's chat shows no reply from me.
- **T3**: only when I say so, approve with 👍; confirm the friend got the text once.
- **T4**: confirm the assistant's own prompt never approved itself.
- **T5**: «صوت CODE» and «كلاهما CODE» — the voice note plays, and «اللَّٰه» sounds right (I judge by ear).
- **T6**: «قائمة العائلة: صوت» then a family member writes; the prompt shows the saved mode.
- **T7**: show the TV link from the panel; I open it on the Samsung and Android TVs. «خصوصية» hides the text.
- **T8** (Siri in the car) and **T9** (brain quality) — guide me; I do them.

If something fails: read `logs\system.log` and `logs\daemon.log`, explain the cause in plain words, and propose the fix. Code changes go to a new branch and a pull request I review; do not push to `main`.

When you finish, write a short report: each test, pass or fail, and what is left, so I can bring it back to the Claude Code session.

## Brain for now: Claude Code with the owner's subscription (no API key)

PR #4 is merged into `main` (22 Dec 2026). Do this on the owner's PC:

1. Close the Salma control panel window (it holds the WhatsApp session; two programs cannot hold it at once).
2. In PowerShell:
   ```
   cd "$env:LOCALAPPDATA\SalmaAssistant"
   claude
   ```
3. Inside Claude Code:
   ```
   /plugin marketplace add CROCOBITE/claude-whatsapp-for-arabic-speakers
   /plugin install whatsapp@claude-whatsapp
   ```
   Scope: "Install for you, in this repo only (local scope)". Then `/exit`.
4. Relaunch in the same folder:
   ```
   claude --model haiku --dangerously-load-development-channels plugin:whatsapp@claude-whatsapp
   ```
   The first start installs dependencies (about 90 s). It uses the same `.whatsapp` folder, so the pairing stays: no new code.
5. Check: `/whatsapp:configure` shows connected. A friend's message should now produce a draft in the self-chat (T2). Nothing is sent without the owner's 👍.
6. Voice replies and Salma on the TV need ffmpeg on PATH in this mode: `winget install Gyan.FFmpeg`, then restart Claude Code.
7. To go back to the panel: `/exit` in Claude Code, then open "Salma Assistant" from the Start menu.
