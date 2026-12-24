# Handoff for Cowork: install «Salma for Chrome» (B6, CR-17)

**From:** Claude Code (Salma project)
**To:** Cowork, on a Windows PC with Google Chrome

## Goal
Install the Salma extension in Chrome in **developer mode**, check that it loads and opens beside WhatsApp Web, and report back. It cannot be linked to Salma at home yet: that needs B5, the VPS and tunnel set up on deploy day, Sun 27 Dec. Until then the panel correctly shows «سَلْمَى فِي البَيْتِ لَا تُجِيبُ» or «غَيْرُ مَرْبُوطَةٍ».

## Rules (all must hold)
- **Send nothing in WhatsApp.** Do not press Send, do not type in any chat, and do not use the extension's «ضَعْهُ فِي صُنْدُوقِ الرِّسَالَةِ» button on a real chat.
- Do not paste any key (`slm_…`), password or phone number into this chat or the report.
- On a **company PC**, do not change company policies, registry settings or IT tools. If Chrome says extensions or developer mode are blocked by the organisation, stop and report that exact message.
- Do not use Azure DevOps, company systems or company skills.
- Do not publish anything on the Chrome Web Store.

## Steps

### 1. Get the extension (the zip from GitHub)
1. In Chrome, signed in to GitHub as the owner, open:
   `https://github.com/CROCOBITE/claude-whatsapp-for-arabic-speakers/actions/workflows/extension-zip.yml`
2. Open the newest green run, preferably on branch `main`, and download the **salma-extension** artifact. GitHub gives `salma-extension.zip`, which holds another `salma-extension.zip` inside.
3. Unzip it **twice** into a folder that will stay where it is: `C:\SalmaExtension`. Chrome loads the extension from this folder, so it must not be deleted or moved.
4. Check that `C:\SalmaExtension\manifest.json` exists, and that `manifest.json` shows `"version": "1.0.0"`.

### 2. Load it in Chrome
1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
   - If the switch is missing or greyed out with "managed by your organisation", **stop**: report it, because the Web Store version will be needed.
3. Click **Load unpacked** and choose `C:\SalmaExtension`.
4. Check that the card «Salma · سلمى — task replies for WhatsApp Web 1.0.0» shows **no red errors**. Report any error text.
5. Click the puzzle icon in the toolbar and pin «Salma».

### 3. Check that it opens (read only)
1. Open `https://web.whatsapp.com` in a tab. If it is not linked on this PC, leave it at the QR page and **do not link it**.
2. Click the «Salma» icon. The side panel opens with a dark gold title «سَلْمَى».
3. Expected now: a red pill «غَيْرُ مَرْبُوطَةٍ», and the link form (address `https://whatsupsalma.crocobite.com`, empty key). **Do not enter a key.**
4. Take one screenshot of the side panel only, with no chats visible, for the owner.

### 4. After deploy day (later, not now)
The owner signs in at `https://whatsupsalma.crocobite.com`, presses «ارْبِطْ إِضَافَةَ كُرُومْ» on the account page, and pastes the key into the panel **himself**.

## Report back to the owner
- Where the zip came from (run date and branch) and the version from `manifest.json`.
- Whether developer mode was allowed (yes, or the exact blocking message).
- Whether the card showed errors (none, or the text).
- Whether the side panel opened and what the pill said.
- Confirm that nothing was sent, nothing was typed into a chat, and no key was entered.
