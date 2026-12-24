# Handoff to Cowork (Opus) — install and test Salma on the owner's PC

You are working on the owner's Windows PC with the Claude in Chrome extension and computer use. Work step by step and report at the end.

## Rules (do not break)
1. Never send a WhatsApp message to anyone unless the owner asks in this chat.
2. Never use the Azure DevOps connection, and no company (AHBS) material.
3. Never type or paste API keys, the phone number or the owner's name into GitHub, chats or files you create. The owner sets keys himself with `setx`.
4. Do not change other settings, and do not press "change number" on the panel (that unlinks WhatsApp).
5. In the report: counts and pass/fail only. Never copy message text.
6. If WhatsApp shows a warning about the account, stop and tell the owner.

## Step 1 — install the newest build (about 5 minutes)
1. In Chrome (signed in to GitHub) open:
   https://github.com/CROCOBITE/claude-whatsapp-for-arabic-speakers/actions/runs/50919299608
2. Under **Artifacts**, download **Salma-Assistant-Setup** and unzip it in Downloads.
3. If the control panel window ("Salma Assistant", a black window) is open, close it.
4. Run `Salma-Assistant-Setup.exe`. SmartScreen: **More info → Run anyway**. Keep every default and finish.
5. The panel opens at http://127.0.0.1:8790 and should say **connected** within a minute. No new pairing code is needed.
6. If Windows Firewall asks about Node.js: allow **Private networks** only.

## Step 2 — tests on the PC
- **T1c archive:** click «أَرْشِيفُ الرَّسَائِلِ». Pass when chats and groups are listed, a chat opens, an Arabic search finds results with and without tashkeel, and Export downloads a file. Report counts only.
- **T1d brain setting:** open `%LOCALAPPDATA%\SalmaAssistant\.whatsapp\config.json` (read only). Pass when `"brain"` contains `"historyScope": "all"`.
- **Group messages saved:** wait until a group gets a new message, then search the archive for a word from it. Pass when it is there.
- **Statuses ignored:** after someone posts a WhatsApp status, it must not appear in the archive or on the screen.

## Step 3 — screen for the TV and iPhone (the owner holds the remote and phone)
1. Read from the panel, under the TV section: the **short address** (e.g. `http://192.168.1.20`) and the **six-digit PIN**. Tell them to the owner.
2. Guide the owner with this page (Arabic and English): https://claude.ai/artifact/VNkMMv8VkGwkVvBjfQAgaW
3. **T7 pass:** on the TV and on the iPhone the screen opens with the PIN, the gold banner goes after one OK/tap, and when a friend writes a direct message Salma says the name and the text. Groups are never spoken.
4. On the PC you may open the short address in Chrome yourself to check it first.

## Step 4 — the brain on the owner's Claude subscription (no API key)
Only if the owner says "yes, start the brain":
1. Close the panel window (two programs cannot hold WhatsApp at once).
2. PowerShell:
   ```
   cd "$env:LOCALAPPDATA\SalmaAssistant"
   claude
   ```
3. Inside Claude Code:
   ```
   /plugin marketplace add CROCOBITE/claude-whatsapp-for-arabic-speakers
   /plugin install whatsapp@claude-whatsapp
   ```
   Scope: local. Then `/exit`.
4. Start it with the small model:
   ```
   claude --model haiku --dangerously-load-development-channels plugin:whatsapp@claude-whatsapp
   ```
   The first start takes about 90 s. It uses the same `.whatsapp` folder, so the pairing stays.
5. Voice and the TV screen need ffmpeg in this mode: `winget install Gyan.FFmpeg`, then restart Claude Code.
6. **T2 pass:** a friend writes; a draft arrives in the owner's self-chat; nothing is sent to the friend. **T3:** the owner 👍 the draft; the friend receives it once.
7. To go back to the panel: `/exit`, then open "Salma Assistant" from the Start menu.

## Report back (copy into the Claude Code chat)
| Test | Result | Note |
|---|---|---|
| Step 1 install | | |
| T1c archive | | counts only |
| T1d brain setting | | |
| Group messages saved | | |
| Statuses ignored | | |
| T7 TV | | |
| T7 iPhone | | |
| T2 / T3 (if started) | | |
Also paste the last 20 lines of `%LOCALAPPDATA%\SalmaAssistant\.whatsapp\logs\system.log` if anything failed (remove phone numbers first).
