# Publishing Salma for Chrome · نَشْرُ الإِضَافَةِ

## 1. First time, by hand (the Web Store API cannot create an item)
1. Make a Chrome Web Store developer account at https://chrome.google.com/webstore/devconsole. There is a one-time fee, and the account must be **yours**. Turn on 2-step verification on that Google account.
2. **New item** → upload `salma-extension-1.0.0.zip`.
3. **Store listing:** copy the texts from [store/listing.md](store/listing.md), and add `store/screenshot-1280x800.png`, `store/promo-440x280.png` and the 128 icon.
4. **Privacy:** fill in the single purpose, the permission reasons and the data usage from `store/listing.md`. Privacy policy URL: `https://github.com/CROCOBITE/claude-whatsapp-for-arabic-speakers/blob/main/docs/extension-privacy.md`
5. **Distribution:** Unlisted. Then **Submit for review**.
6. Note two IDs: the **item ID** (32 letters, on the item's page) and the **publisher ID** (Account page of the dashboard).

## 2. Connect GitHub (once)
1. In Google Cloud Console, create a project, then enable the **Chrome Web Store API**.
2. **OAuth consent screen:** External, add yourself as a test user. Then **Credentials** → **Create OAuth client ID** → **Desktop app**. Keep the client ID and secret.
3. Get a refresh token, for example at https://developers.google.com/oauthplayground:
   - In the ⚙ settings, tick "Use your own OAuth credentials" and enter the client ID and secret.
   - Scope: `https://www.googleapis.com/auth/chromewebstore`.
   - Authorize, then **Exchange authorization code for tokens**, and copy the refresh token.
4. In GitHub, go to the repository → **Settings** → **Environments** → **New environment** `chrome-web-store`. Add these **secrets**:
   `CWS_CLIENT_ID`, `CWS_CLIENT_SECRET`, `CWS_REFRESH_TOKEN`, `CWS_PUBLISHER_ID`, `CWS_EXTENSION_ID`
   Never paste them in a chat or an issue. You can add yourself as a required reviewer on that environment, so that each publish waits for your click.

## 3. Every update after that (automatic)
1. Raise `"version"` in `extension/manifest.json`, for example 1.0.1, and merge it into `main`.
2. Push a matching tag: on GitHub go to **Releases** → **Draft a new release** → tag `ext-v1.0.1` → **Publish release**. A plain `git push origin ext-v1.0.1` works too.
3. The **Publish Chrome extension** workflow zips the extension, uploads it, and submits it for review. Users get the update once Google approves it.

Upload only, without publishing: run the workflow by hand (Actions → Publish Chrome extension → Run workflow) with **publish** off.
