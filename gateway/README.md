# Salma gateway · بَوَّابَةُ سَلْمَى (B5, WBS 5.4)

The sign-in gate for `https://whatsupsalma.crocobite.com`. It runs on the Egyptian VPS behind Caddy and keeps only what sign-in needs:
- a password hash (scrypt);
- the public keys of your passkeys;
- hashes of one-time recovery codes;
- a sign-in log.

**It never stores or sees a WhatsApp message.** Those stay on the home PC.

بَوَّابَةُ الدُّخُولِ إِلَى سَلْمَى مِنْ خَارِجِ البَيْتِ. لَا تَحْفَظُ رِسَالَةً وَاحِدَةً؛ الرَّسَائِلُ عَلَى حَاسُوبِ البَيْتِ وَحْدَهُ.

## How you sign in
- **Face ID passkey** (WebAuthn, user verification required). Needs iOS 16 or newer.
- **Fallback:** password **and** one recovery code from the paper sheet. A password alone never works, and each code works once.
- 5 failed attempts in 15 minutes lock every sign-in path for 15 minutes.
- A session lasts 12 hours, in a `__Host-` cookie (`Secure`, `HttpOnly`, `SameSite=Strict`). Restarting the gateway signs everyone out.
- **Chrome extension (B6):** «ارْبِطْ إِضَافَةَ كُرُومْ» on the account page makes a device key (`slm_…`, 90 days, at most 5, stored as hashes). With `Authorization: Bearer`, `/auth/check` lets it through to `/tv/ext/*` only. It never reaches the archive or the account page. «افْصِلْ كُلَّ الإِضَافَاتِ» revokes them all.
- The account page can add a passkey, issue new recovery codes (the old ones stop working), sign out, and sign out every device.

## On the VPS (after WBS 5.1–5.2)
```bash
sudo useradd --system --home /var/lib/salma-gateway --shell /usr/sbin/nologin salma-gw
sudo install -d -m 700 -o salma-gw /var/lib/salma-gateway
cd /opt/salma/gateway && npm ci --omit=dev
sudo -u salma-gw SALMA_GW_DIR=/var/lib/salma-gateway npm start        # listens on 127.0.0.1:9080
sudo -u salma-gw SALMA_GW_DIR=/var/lib/salma-gateway npm run init     # prints the one-time setup link
```
Open the printed link on the iPhone within 30 minutes. Then: set a password, add Face ID, and write the 10 recovery codes on paper.

Caddy, which handles HTTPS by itself:
```
whatsupsalma.crocobite.com {
	header Strict-Transport-Security "max-age=31536000; includeSubDomains"
	@gate path /login /setup /setup/* /auth/* /account /account/* /static/*
	handle @gate {
		reverse_proxy 127.0.0.1:9080
	}
	handle {
		forward_auth 127.0.0.1:9080 {
			uri /auth/check
		}
		# WBS 5.5: the home PC through the WireGuard tunnel. The screen key
		# is added here, after sign-in; the extension's key is not passed on.
		reverse_proxy 10.66.0.2:8787 {
			header_up X-Salma-Tv-Key {env.SALMA_TV_KEY}
			header_up -Authorization
		}
	}
}
```

## Settings
| Variable | Default |
|---|---|
| `SALMA_GW_DIR` | `/var/lib/salma-gateway` (auth.json and auth.log, mode 600) |
| `SALMA_GW_RPID` | `whatsupsalma.crocobite.com` |
| `SALMA_GW_PORT` | `9080` (127.0.0.1 only) |

To start over: `node --experimental-strip-types cli.ts reset`, restart, then `npm run init`.

## Tests
`npm test`: password, recovery codes, setup token, lockout, sessions and the store file. It also runs the full flow with a **software passkey**: setup with Face ID, passkey sign-in, a wrong site refused, sign-in without user verification refused, the password + code fallback, lockout, the 12-hour expiry, cross-site posts refused, and strict headers.
