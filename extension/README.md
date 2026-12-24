# Salma for Chrome · إِضَافَةُ سَلْمَى لِكُرُومْ (B6, CR-17)

At work, where you only have Chrome and WhatsApp Web, this extension takes the place of the TV and the phone screen. It shows your **open tasks** and the **replies Salma prepared** at home: the task card, what is missing, and the questions or the confirmation. One click puts a reply into **WhatsApp Web's message box**. **You read it, edit it, and press Send yourself.**

فِي العَمَلِ، حَيْثُ لَيْسَ عِنْدَكَ إِلَّا كُرُومْ وَWhatsApp Web، تَعْرِضُ هَذِهِ الإِضَافَةُ مَهَامَّكَ وَالرُّدُودَ الَّتِي أَعَدَّتْهَا سَلْمَى فِي البَيْتِ، وَتَضَعُ الرَّدَّ فِي صُنْدُوقِ الرِّسَالَةِ، وَأَنْتَ تَضْغَطُ «إِرْسَالٌ».

## What it never does
- It never presses Send and never types Enter.
- It reads nothing from your chats except the open chat's title, which it uses to check that you are in the right chat.
- It sends nothing to anyone but your own Salma at `whatsupsalma.crocobite.com`, using a device key that you can revoke.
- It cannot open the archive. The device key opens only the tasks feed.

When you press Send, home Salma sees your message and closes the matching draft. If you edited the reply, your edit becomes a training example.

## Install for testing (developer mode)
1. Download the `salma-extension` zip from the repository's Actions page (workflow **Chrome extension zip**) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**. If your company has turned this off, it cannot be used: wait for the Web Store version.
3. Click **Load unpacked** and choose the unzipped folder.
4. Pin «Salma», then click it. The side panel opens.

## Link it to your Salma
1. On your phone, or in Chrome (Chrome shows a QR for the phone's Face ID), open `https://whatsupsalma.crocobite.com` and sign in.
2. On **حِسَابُكَ**, press «ارْبِطْ إِضَافَةَ كُرُومْ». A key starting `slm_` appears once; it is valid for 90 days.
3. Paste it into the side panel's settings and save.

To cut the link at any time, press «افْصِلْ كُلَّ الإِضَافَاتِ» on the account page.

This needs B5 to be live: the VPS, the tunnel, and the screen through the tunnel. Until then the panel says «سَلْمَى فِي البَيْتِ لَا تُجِيبُ».

## Publish on the Chrome Web Store (the owner's own account)

The full steps, including connecting GitHub so that every new version is published automatically, are in [PUBLISHING.md](PUBLISHING.md).

1. Make a Chrome Web Store developer account. There is a one-time fee, paid by you; the account must be yours.
2. Upload the zip.
   - **Single purpose:** "Show the user's own assistant's tasks and prepared replies, and fill WhatsApp Web's message box; the user sends."
   - **Permissions:**
     - `sidePanel`: the panel UI.
     - `storage`: the server address and device key, on this computer only.
     - Host `web.whatsapp.com`: read the open chat's title and fill the box.
     - Host `whatsupsalma.crocobite.com`: the user's own server.
   - **Privacy policy URL:** the GitHub page of `docs/extension-privacy.md`.
   - **Screenshots:** 1280×800 of the side panel. Make them with invented data, never real chats.
   - **Visibility:** *Unlisted* is enough for you alone.
3. Google's review takes from a few days to a few weeks.

## Tests
- `npm test` (in `tests/extension.test.ts`) checks:
  - the manifest has the smallest permissions;
  - the content script has no Enter key, no click and no network;
  - the panel never uses `innerHTML`;
  - name matching, server and key checks;
  - the feed route.
- An end-to-end Playwright run loaded the real extension against a mock WhatsApp Web and a mock feed. It confirmed four things:
  - the key is sent;
  - the reply lands in the right chat's box;
  - nothing is sent;
  - a different open chat is refused.
