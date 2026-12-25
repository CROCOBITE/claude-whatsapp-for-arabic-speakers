# Critical path · المَسَارُ الحَرِجُ

*Status date: 25 Dec 2026. Done and in-progress bars are actual; later bars are the proposed plan, B5 was approved on 23 Dec to run in parallel with B0.*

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
  Groups, status, mind map (CR-09) · update, QR, phone controls (CR-10…12) :done, crit, P5, 2026-12-22, 2d
  Archive, task clarifier, clock fix (CR-14…16); merge all PRs; releases 1.24.0–1.24.2 :done, crit, P6, 2026-12-23, 3d
  Easy panel, dark/light and read-aloud, security fixes (CR-18, CR-19) · 1.25.0–1.26.1 :done, P6b, 2026-12-25, 1d
  Install 1.26.1 (Cowork, unattended); device tests T1–T9 on TV, iPhone and Android app :active, crit, P7, 2026-12-24, 8d
  Review gate :crit, milestone, M1, 2027-01-01, 0d
  Fixes from the tests; free brain options review (28 Dec) :crit, P8, 2027-01-02, 9d
  Owner acceptance :crit, P9, 2027-01-11, 4d
  B0 sign-off :crit, milestone, M2, 2027-01-15, 0d
  section B5 · whatsupsalma.crocobite.com
  B5 charter approved (CR-13), in parallel with B0 :done, crit, Q0, 2026-12-23, 1d
  LDC VPS bought (deal done 24 Dec); DNS on deploy day :done, crit, Q1, 2026-12-24, 1d
  Sign-in - Face ID passkey, password, recovery codes (no server needed) :done, Q4, 2026-12-23, 2d
  Deploy day (Sun 27 Dec) - harden the server with deploy/vps/setup.sh :crit, Q2, 2026-12-27, 1d
  Encrypted tunnel PC ↔ server, HTTPS certificate :crit, Q3, 2026-12-27, 2d
  Screen and archive through the tunnel (read-only first) :crit, Q5, 2026-12-29, 4d
  Security tests (gate G1) :crit, Q6, 2027-01-02, 4d
  Owner acceptance outside the house (after B0 sign-off) :crit, Q7, 2027-01-16, 2d
  B5 go-live :crit, milestone, M3, 2027-01-18, 0d
  section B6 · Chrome extension at work
  B6 approved (CR-17) - Chrome extension instead of TV and phone at work :done, crit, X0, 2026-12-24, 1d
  Extension code and tests - device key, tasks feed, side panel, fill the box :done, crit, X1, 2026-12-24, 1d
  Developer-mode test on the work PC with WhatsApp Web (owner) :X2, 2026-12-27, 3d
  No Web Store - tasks tab (no install) + the swipe app PWA for every device (CR-20) :done, X3, 2026-12-24, 2d
  Live through B5 - device key, real tasks feed at work :crit, X4, 2027-01-06, 3d
  Owner acceptance at work (after B0 sign-off) :crit, X5, 2027-01-16, 2d
  B6 go-live :crit, milestone, M4, 2027-01-18, 0d
```

| # | Task | المُهِمَّةُ | Dates | State | Critical |
|---|---|---|---|---|---|
| P0 | Research and plan | البَحْثُ وَالخُطَّةُ | 19 Dec | ✅ done | ● |
| P1 | Core build: daemon, drafts, Q&A, brain, TV, voice | البِنَاءُ الأَسَاسِيُّ | 19 Dec – 20 Dec | ✅ done | ● |
| P2 | Windows installer and control panel (CR-02) | مُثَبِّتُ وِينْدُوز وَاللَّوْحَةُ | 21 Dec | ✅ done | ● |
| P3 | Archive, short TV address, Salma on TV, phone (CR-04…08) | الأَرْشِيفُ وَالتِّلْفَازُ وَالهَاتِفُ | 21 Dec – 22 Dec | ✅ done |  |
| P4 | First device test on the PC (Cowork) | أَوَّلُ تَجْرِبَةٍ عَلَى الحَاسُوبِ | 22 Dec | ✅ done | ● |
| P5 | Groups, status, mind map (CR-09) · update, QR, phone controls (CR-10…12) | المَجْمُوعَاتُ وَالتَّحْدِيثُ وَQR | 22 Dec – 23 Dec | ✅ done | ● |
| P6 | Archive, task clarifier, clock fix (CR-14…16); merge all PRs; releases 1.24.0–1.24.2 | الأَرْشِيفُ وَالمَهَامُّ وَالسَّاعَةُ وَالإِصْدَارَاتُ | 23 Dec – 25 Dec | ✅ done | ● |
| P6b | Easy panel, dark/light and read-aloud, security fixes (CR-18, CR-19) · 1.25.0–1.26.1 | اللَّوْحَةُ السَّهْلَةُ وَالأَوْضَاعُ وَالأَمَانُ | 25 Dec | ✅ done |  |
| P7 | Install 1.26.1 (Cowork, unattended); device tests T1–T9 on TV, iPhone and Android app | التَّثْبِيتُ وَتَجَارِبُ الأَجْهِزَةِ | 24 Dec – 31 Dec | 🔶 in progress | ● |
| M1 | Review gate | مُرَاجَعَةُ المَرْحَلَةِ | 01 Jan | ⏳ planned | ● |
| P8 | Fixes from the tests; free brain options review (28 Dec) | الإِصْلَاحَاتُ | 02 Jan – 10 Jan | ⏳ planned | ● |
| P9 | Owner acceptance | قَبُولُ المَالِكِ | 11 Jan – 14 Jan | ⏳ planned | ● |
| M2 | B0 sign-off | إِقْفَالُ الخَطِّ صِفْر | 15 Jan | ⏳ planned | ● |
| Q0 | B5 charter approved (CR-13), in parallel with B0 | اعْتِمَادُ مِيثَاقِ الخَطِّ ٥ | 23 Dec | ✅ done | ● |
| Q1 | LDC VPS bought (deal done 24 Dec); DNS on deploy day | عَرْضُ السِّعْرِ وَشِرَاءُ الخَادِمِ وَالنِّطَاقُ | 24 Dec | ✅ done | ● |
| Q4 | Sign-in: Face ID passkey, password, recovery codes (no server needed) | الدُّخُولُ بِبَصْمَةِ الوَجْهِ | 23 Dec – 24 Dec | ✅ done |  |
| Q2 | Deploy day (Sun 27 Dec): harden the server with deploy/vps/setup.sh | تَحْصِينُ الخَادِمِ | 27 Dec | ⏳ planned | ● |
| Q3 | Encrypted tunnel PC ↔ server, HTTPS certificate | النَّفَقُ المُشَفَّرُ وَشَهَادَةُ HTTPS | 27 Dec – 28 Dec | ⏳ planned | ● |
| Q5 | Screen and archive through the tunnel (read-only first) | الشَّاشَةُ وَالأَرْشِيفُ عَبْرَ النَّفَقِ | 29 Dec – 01 Jan | ⏳ planned | ● |
| Q6 | Security tests (gate G1) | اخْتِبَارَاتُ الأَمَانِ | 02 Jan – 05 Jan | ⏳ planned | ● |
| Q7 | Owner acceptance outside the house (after B0 sign-off) | قَبُولُ المَالِكِ خَارِجَ البَيْتِ | 16 Jan – 17 Jan | ⏳ planned | ● |
| M3 | B5 go-live | تَشْغِيلُ الخَطِّ ٥ | 18 Jan | ⏳ planned | ● |
| X0 | B6 approved (CR-17): Chrome extension instead of TV and phone at work | اعْتِمَادُ الخَطِّ ٦: إِضَافَةُ كُرُومْ | 24 Dec | ✅ done | ● |
| X1 | Extension code and tests: device key, tasks feed, side panel, fill the box | كُودُ الإِضَافَةِ وَاخْتِبَارَاتُهَا | 24 Dec | ✅ done | ● |
| X2 | Developer-mode test on the work PC with WhatsApp Web (owner) | تَجْرِبَتُهَا عَلَى حَاسُوبِ العَمَلِ | 27 Dec – 29 Dec | ⏳ planned |  |
| X3 | No Web Store: tasks tab (no install) + the swipe app PWA for every device (CR-20) | تَبْوِيبُ المَهَامِّ وَتَطْبِيقُ السَّحْبِ | 24 Dec – 25 Dec | ✅ done |  |
| X4 | Live through B5: device key, real tasks feed at work | التَّشْغِيلُ عَبْرَ الخَطِّ ٥ | 06 Jan – 08 Jan | ⏳ planned | ● |
| X5 | Owner acceptance at work (after B0 sign-off) | قَبُولُ المَالِكِ فِي العَمَلِ | 16 Jan – 17 Jan | ⏳ planned | ● |
| M4 | B6 go-live | تَشْغِيلُ الخَطِّ ٦ | 18 Jan | ⏳ planned | ● |

**Why this is the critical path:** every B0 task after the first device test waits for the one before it, and the 15 Jan sign-off waits for owner acceptance on the real TV and iPhone. B5 runs in parallel (owner's decision, 23 Dec). Its own critical path is the server: quote and purchase → hardening → tunnel → screen through the tunnel → security tests. The sign-in work (Q4) needs no server and has float. Owner acceptance of B5 is placed after B0 sign-off, so the two acceptance tests do not compete for the owner's time. B6 (the Chrome extension, CR-17, 24 Dec) is coded already; going live needs the B5 tunnel (Q5), so it shares B5's critical path. The Web Store review and the developer-mode test run beside it with float.

**لِمَاذَا هَذَا هُوَ المَسَارُ الحَرِجُ:** كُلُّ مُهِمَّةٍ بَعْدَ أَوَّلِ تَجْرِبَةٍ تَنْتَظِرُ الَّتِي قَبْلَهَا، وَإِقْفَالُ الخَطِّ «صِفْر» فِي ١٥ يَنَايِرَ يَنْتَظِرُ قَبُولَكَ عَلَى التِّلْفَازِ وَالآيْفُونِ. وَالخَطُّ ٥ يَسِيرُ مُوَازِيًا، وَمَسَارُهُ الحَرِجُ هُوَ الخَادِمُ: الشِّرَاءُ ثُمَّ التَّحْصِينُ ثُمَّ النَّفَقُ ثُمَّ الاخْتِبَارُ؛ وَقَبُولُكَ لَهُ بَعْدَ إِقْفَالِ «صِفْر». وَالخَطُّ ٦، أَيْ إِضَافَةُ كُرُومْ، مَكْتُوبٌ الآنَ، وَتَشْغِيلُهُ يَنْتَظِرُ نَفَقَ الخَطِّ ٥، فَمَسَارُهُ الحَرِجُ مَسَارُهُ؛ وَمُرَاجَعَةُ المَتْجَرِ وَتَجْرِبَةُ وَضْعِ المُطَوِّرِ بِجَانِبِهِ لَهُمَا فُسْحَةٌ.
