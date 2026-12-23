# Critical path · المَسَارُ الحَرِجُ

*Status date: 23 Dec 2026. Done and in-progress bars are actual; later bars are the proposed plan, pending the owner's decision on B5 (after B0).*

```mermaid
gantt
  dateFormat YYYY-MM-DD
  axisFormat %d %b
  todayMarker stroke-width:3px,stroke:#d4af37
  section B0 · WhatsApp, voice, TV, Siri
  Research and plan :done, crit, P0, 2026-12-19, 1d
  Core build - daemon, drafts, Q&A, brain, TV, voice :done, crit, P1, 2026-12-19, 2d
  Windows installer and control panel (CR-02) :done, crit, P2, 2026-12-21, 1d
  Archive, short TV address, Salma on TV, phone (CR-04…08) :done, P3, 2026-12-21, 2d
  First device test on the PC (Cowork) :done, crit, P4, 2026-12-22, 1d
  Groups, status, mind map (CR-09) · update, QR, phone controls (CR-10…12) :active, crit, P5, 2026-12-22, 2d
  Merge PRs 5, 6, 7 and build the new installer :crit, P6, 2026-12-24, 1d
  Install on the PC; device tests T1–T9 on TV and iPhone :crit, P7, 2026-12-25, 7d
  Review gate :crit, milestone, M1, 2027-01-01, 0d
  Fixes from the tests; free brain options review (28 Dec) :crit, P8, 2027-01-02, 9d
  Owner acceptance :crit, P9, 2027-01-11, 4d
  B0 sign-off :crit, milestone, M2, 2027-01-15, 0d
  section B5 · whatsupsalma.crocobite.com
  B5 charter and approval (CR-13) :crit, Q0, 2027-01-16, 2d
  Buy the Egyptian VPS; point the subdomain :crit, Q1, 2027-01-18, 2d
  Harden the server :crit, Q2, 2027-01-20, 2d
  Encrypted tunnel PC ↔ server, HTTPS certificate :crit, Q3, 2027-01-22, 4d
  Sign-in - Face ID passkey, password, recovery codes :crit, Q4, 2027-01-26, 7d
  Screen and archive through the tunnel (read-only first) :crit, Q5, 2027-02-02, 4d
  Security tests :crit, Q6, 2027-02-06, 4d
  Owner acceptance outside the house :crit, Q7, 2027-02-10, 2d
  B5 go-live :crit, milestone, M3, 2027-02-12, 0d
```

| # | Task | المُهِمَّةُ | Dates | State | Critical |
|---|---|---|---|---|---|
| P0 | Research and plan | البَحْثُ وَالخُطَّةُ | 19 Dec | ✅ done | ● |
| P1 | Core build: daemon, drafts, Q&A, brain, TV, voice | البِنَاءُ الأَسَاسِيُّ | 19 Dec – 20 Dec | ✅ done | ● |
| P2 | Windows installer and control panel (CR-02) | مُثَبِّتُ وِينْدُوز وَاللَّوْحَةُ | 21 Dec | ✅ done | ● |
| P3 | Archive, short TV address, Salma on TV, phone (CR-04…08) | الأَرْشِيفُ وَالتِّلْفَازُ وَالهَاتِفُ | 21 Dec – 22 Dec | ✅ done |  |
| P4 | First device test on the PC (Cowork) | أَوَّلُ تَجْرِبَةٍ عَلَى الحَاسُوبِ | 22 Dec | ✅ done | ● |
| P5 | Groups, status, mind map (CR-09) · update, QR, phone controls (CR-10…12) | المَجْمُوعَاتُ وَالتَّحْدِيثُ وَQR | 22 Dec – 23 Dec | 🔶 in progress | ● |
| P6 | Merge PRs 5, 6, 7 and build the new installer | دَمْجُ ٥ وَ٦ وَ٧ وَبِنَاءُ نُسْخَةٍ | 24 Dec | ⏳ planned | ● |
| P7 | Install on the PC; device tests T1–T9 on TV and iPhone | التَّثْبِيتُ وَتَجَارِبُ الأَجْهِزَةِ | 25 Dec – 31 Dec | ⏳ planned | ● |
| M1 | Review gate | مُرَاجَعَةُ المَرْحَلَةِ | 01 Jan | ⏳ planned | ● |
| P8 | Fixes from the tests; free brain options review (28 Dec) | الإِصْلَاحَاتُ | 02 Jan – 10 Jan | ⏳ planned | ● |
| P9 | Owner acceptance | قَبُولُ المَالِكِ | 11 Jan – 14 Jan | ⏳ planned | ● |
| M2 | B0 sign-off | إِقْفَالُ الخَطِّ صِفْر | 15 Jan | ⏳ planned | ● |
| Q0 | B5 charter and approval (CR-13) | مِيثَاقُ الخَطِّ ٥ وَاعْتِمَادُهُ | 16 Jan – 17 Jan | ⏳ planned | ● |
| Q1 | Buy the Egyptian VPS; point the subdomain | شِرَاءُ الخَادِمِ المِصْرِيِّ وَالنِّطَاقِ | 18 Jan – 19 Jan | ⏳ planned | ● |
| Q2 | Harden the server | تَحْصِينُ الخَادِمِ | 20 Jan – 21 Jan | ⏳ planned | ● |
| Q3 | Encrypted tunnel PC ↔ server, HTTPS certificate | النَّفَقُ المُشَفَّرُ وَشَهَادَةُ HTTPS | 22 Jan – 25 Jan | ⏳ planned | ● |
| Q4 | Sign-in: Face ID passkey, password, recovery codes | الدُّخُولُ بِبَصْمَةِ الوَجْهِ | 26 Jan – 01 Feb | ⏳ planned | ● |
| Q5 | Screen and archive through the tunnel (read-only first) | الشَّاشَةُ وَالأَرْشِيفُ عَبْرَ النَّفَقِ | 02 Feb – 05 Feb | ⏳ planned | ● |
| Q6 | Security tests | اخْتِبَارَاتُ الأَمَانِ | 06 Feb – 09 Feb | ⏳ planned | ● |
| Q7 | Owner acceptance outside the house | قَبُولُ المَالِكِ خَارِجَ البَيْتِ | 10 Feb – 11 Feb | ⏳ planned | ● |
| M3 | B5 go-live | تَشْغِيلُ الخَطِّ ٥ | 12 Feb | ⏳ planned | ● |

**Why this is the critical path:** every B0 task after the first device test waits for the one before it, and the 15 Jan sign-off waits for owner acceptance on the real TV and iPhone. B5 starts only after B0 sign-off (recommended), so any B0 delay moves B5 go-live day for day. The only task with float is P3, which ran beside the installer work.

**لِمَاذَا هَذَا هُوَ المَسَارُ الحَرِجُ:** كُلُّ مُهِمَّةٍ بَعْدَ أَوَّلِ تَجْرِبَةٍ تَنْتَظِرُ الَّتِي قَبْلَهَا، وَإِقْفَالُ الخَطِّ «صِفْر» فِي ١٥ يَنَايِرَ يَنْتَظِرُ قَبُولَكَ عَلَى التِّلْفَازِ وَالآيْفُونِ. وَالخَطُّ ٥ يَبْدَأُ بَعْدَهُ، فَكُلُّ تَأْخِيرٍ فِي «صِفْر» يُؤَخِّرُهُ بِقَدْرِهِ.
