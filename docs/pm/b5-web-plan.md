# B5 · Salma on whatsupsalma.crocobite.com — plan before code
# الخَطُّ ٥ · سَلْمَى عَلَى النِّطَاقِ الفَرْعِيِّ — خُطَّةٌ قَبْلَ الكُودِ

*Proposed and **approved by the owner on 23 Dec 2026** (CR-13), to run **in parallel with B0**. Method: PMBOK 8: Governance (charter, integrated change control, phase gates) and Risk (one iterative analysis, responses, monitoring). Gate G0 is open.*

## 1. The decision in one line · القَرَارُ فِي سَطْرٍ

Reach Salma's screen and archive from anywhere at `https://whatsupsalma.crocobite.com`, **while every message and the WhatsApp session stay on the home PC**. A small server in Egypt is only an encrypted doorway: it stores nothing.

تَصِلُ إِلَى شَاشَةِ سَلْمَى وَأَرْشِيفِهَا مِنْ أَيِّ مَكَانٍ، وَتَبْقَى الرَّسَائِلُ وَجَلْسَةُ الوَاتْسَاب عَلَى حَاسُوبِ البَيْتِ. وَالخَادِمُ فِي مِصْرَ بَابٌ مُشَفَّرٌ فَقَطْ، لَا يَحْفَظُ شَيْئًا.

## 2. Owner decisions already taken (23 Dec) · قَرَارَاتُ المَالِكِ

| Question | Decision |
|---|---|
| Where the data lives | **The home PC keeps all data.** The server is a doorway only. |
| Server location | **Egypt**: a VPS at Link Datacenter (LDC, Cairo), not Hostinger, so traffic ends on an Egyptian server. The domain can stay at Hostinger; only its DNS record points to the Egyptian server. |
| Sign-in | **Face ID passkey**, with a password and printed recovery codes as the fallback. |
| Timing against B0 | **In parallel with B0** (owner's choice). Owner acceptance of B5 waits until after B0 sign-off, so the two acceptance tests do not compete. See the [critical path](critical-path.md). |

## 3. Architecture · البِنَاءُ

```
iPhone (Safari, anywhere)
   │  HTTPS (TLS 1.3, Let's Encrypt certificate for whatsupsalma.crocobite.com)
   ▼
Egyptian VPS (LDC) — Caddy reverse proxy + sign-in gate; stores NOTHING but the sign-in keys
   │  WireGuard tunnel (encrypted, opened FROM the PC outwards; no router port is opened)
   ▼
Home PC — Salma panel, screen and archive (127.0.0.1 and the tunnel only)
```

- **The PC dials out.** The router stays closed; no port forwarding.
- **Two locks.** Without a valid passkey session the server sends nothing on to the PC, and the PC also checks a per-session token. One stolen password or one hacked server alone is not enough.
- **Read-only first.** The first release shows the screen and the archive only. Approving or sending drafts from outside stays in WhatsApp itself (👍), as today.
- **The PC is the only store.** When the PC is off, the site says «الحَاسُوبُ مُطْفَأٌ» and shows nothing.

## 4. Scope · النِّطَاقُ

**In:** the subdomain and its certificate; the Egyptian VPS, hardened; the WireGuard tunnel; passkey sign-in with password and recovery codes; the screen and archive through the tunnel; a sign-in log on the PC; a security test; a bilingual guide.

**Out (later CRs):** sending or approving from the website; running Salma itself on the server; more users than the owner; a phone app.

## 5. WBS and milestones · هَيْكَلُ العَمَلِ وَالمَعَالِمُ

| WBS | Work package | Est. days | Dates (parallel) |
|---|---|---|---|
| 5.0 | Charter and approval (CR-13), gate G0 | — | ✅ 23 Dec |
| 5.1 | ✅ VPS bought 24 Dec (deal done); DNS on deploy day · LDC quote and purchase (Ubuntu 24.04 LTS, 1 vCPU, 1–2 GB RAM, public IPv4); DNS A record at Hostinger | 7 (vendor wait) | ✅ 24 Dec |
| 5.4 | ✅ code and tests 23 Dec ([gateway/](../../gateway/README.md)) · Sign-in: WebAuthn passkey (Face ID), password (scrypt, built into Node: no native addon on the VPS; OWASP-accepted), 10 recovery codes, 12-hour sessions, lockout after 5 failures. Built and tested without the server | 10 (float) | 24 Dec – 2 Jan |
| 5.2 | ✅ script ready 24 Dec ([deploy/](../../deploy/README.md)), runs when the VPS arrives · Harden: SSH keys only, no root login, firewall (443 and WireGuard only), automatic security updates, fail2ban | 2 | **Sun 27 Dec (deploy day)** |
| 5.3 | ✅ scripts ready 24 Dec (VPS + PC), Caddyfile checked with Caddy and rehearsed locally · WireGuard tunnel PC → VPS; Caddy with automatic HTTPS; HSTS | 4 | 27–28 Dec |
| 5.5 | ✅ routing and «PC is off» page ready 24 Dec · Screen and archive through the tunnel, read-only; "PC is off" page | 4 | 29 Dec – 1 Jan |
| 5.6 | Security tests: OWASP ASVS L2 checklist, TLS scan (A+), port scan, CodeQL, a short manual penetration test | 4 | 2–5 Jan, gate G1 |
| 5.7 | Owner acceptance on the iPhone outside the house (after B0 sign-off) | 2 | 16–17 Jan |
| M | **B5 go-live** | — | **18 Jan 2027** |

Critical path of B5: 5.1 → 5.2 → 5.3 → 5.5 → 5.6 → 5.7. The VPS was bought on 24 Dec, and deployment is **Sunday 27 Dec** with `deploy/README.md`. Owner acceptance stays after B0 sign-off (16–17 Jan); go-live is 18 Jan.

## 6. Risks · المَخَاطِرُ

| # | Risk (threat or opportunity) | P | I | Response |
|---|---|---|---|---|
| R1 | Someone outside reaches the archive | L | Very high | **Mitigate:** passkey and second check on the PC, read-only, sign-in log, alerts in WhatsApp on each new sign-in |
| R2 | The VPS is hacked | L | High | **Mitigate:** it stores no messages; hardening; updates; tunnel keys can be revoked from the PC in one step |
| R3 | The iPhone's iOS is too old for passkeys (iOS 16+ is needed) | M | Medium | **Accept with fallback:** password plus recovery codes; check the iOS version in 5.0 |
| R4 | B5 work delays B0 (15 Jan) | M | High | **Mitigate** (owner chose parallel): B0 tasks come first on any clash; B5 needs the owner only for the purchase and the final acceptance, which is set after 15 Jan |
| R5 | LDC plan, price or support does not fit | M | Low | **Accept / switch:** any Egyptian VPS with Ubuntu and a public IPv4 works; the design does not depend on LDC |
| R6 | The home internet or PC is down | M | Low | **Accept:** the site shows "PC is off"; nothing is lost |
| O1 | The same tunnel can later carry B1–B4 channels | M | Positive | **Exploit:** keep the tunnel generic |

Risk appetite (owner): **no message ever stored outside the PC**. That is the threshold that rules out running Salma on the server in B5.

## 7. Costs to confirm · التَّكَالِيفُ

- LDC VPS: monthly, in EGP. An old directory listing shows an "Economy" VPS at EGP 225/month (2022); **confirm the current price with LDC**.
- Domain: already owned (crocobite.com). Certificate: free (Let's Encrypt).
- Everything else is open-source (Caddy, WireGuard), MIT-compatible.

## 8. Governance · الحَوْكَمَةُ

- **CR-13:** open baseline B5 with this scope. Approval opens gate G0.
- **Gates:** G0 (charter) → G1 (security tests passed) → go-live. The owner may stop B5 at any gate.
- **Change control:** anything that sends messages, stores data off the PC, or adds users is a new CR.
- **Lessons learned:** from B0's device tests (typing on the TV and phone is hard; prefer a tap or a scan) shape the sign-in screen.
- **Never used:** Azure DevOps or any company material.

## 9. What the owner decides next · المَطْلُوبُ مِنْكَ

1. ✅ CR-13 approved, in parallel (23 Dec).
2. Ask LDC for a quote: Linux VPS, Ubuntu 24.04, 1 vCPU, 1–2 GB RAM, 20 GB disk, one public IPv4, in Egypt.
3. Check the iPhone: Settings → General → About → iOS version (16 or newer for Face ID passkeys).
