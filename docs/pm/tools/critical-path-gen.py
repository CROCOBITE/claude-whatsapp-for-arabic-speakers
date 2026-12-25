#!/usr/bin/env python3
# Regenerates docs/pm/critical-path.md (Mermaid) and docs/pm/critical-path.html
# from the task list T below. Edit T, then: python3 docs/pm/tools/critical-path-gen.py
import os
PM = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import datetime as dt, html

D = dt.date
START, END = D(2026, 12, 19), D(2027, 1, 20)
TODAY = D(2026, 12, 25)
# (id, phase, en, ar, start, end, state, critical)  state: done / now / plan
T = [
 ('P0', 'B0', 'Research and plan', 'البَحْثُ وَالخُطَّةُ', D(2026,12,19), D(2026,12,19), 'done', True),
 ('P1', 'B0', 'Core build: daemon, drafts, Q&A, brain, TV, voice', 'البِنَاءُ الأَسَاسِيُّ', D(2026,12,19), D(2026,12,20), 'done', True),
 ('P2', 'B0', 'Windows installer and control panel (CR-02)', 'مُثَبِّتُ وِينْدُوز وَاللَّوْحَةُ', D(2026,12,21), D(2026,12,21), 'done', True),
 ('P3', 'B0', 'Archive, short TV address, Salma on TV, phone (CR-04…08)', 'الأَرْشِيفُ وَالتِّلْفَازُ وَالهَاتِفُ', D(2026,12,21), D(2026,12,22), 'done', False),
 ('P4', 'B0', 'First device test on the PC (Cowork)', 'أَوَّلُ تَجْرِبَةٍ عَلَى الحَاسُوبِ', D(2026,12,22), D(2026,12,22), 'done', True),
 ('P5', 'B0', 'Groups, status, mind map (CR-09) · update, QR, phone controls (CR-10…12)', 'المَجْمُوعَاتُ وَالتَّحْدِيثُ وَQR', D(2026,12,22), D(2026,12,23), 'done', True),
 ('P6', 'B0', 'Archive, task clarifier, clock fix (CR-14…16); merge all PRs; releases 1.24.0–1.24.2', 'الأَرْشِيفُ وَالمَهَامُّ وَالسَّاعَةُ وَالإِصْدَارَاتُ', D(2026,12,23), D(2026,12,25), 'done', True),
 ('P6b', 'B0', 'Easy panel, dark/light and read-aloud, security fixes (CR-18, CR-19) · 1.25.0–1.26.1', 'اللَّوْحَةُ السَّهْلَةُ وَالأَوْضَاعُ وَالأَمَانُ', D(2026,12,25), D(2026,12,25), 'done', False),
 ('P7', 'B0', 'Install 1.26.1 (Cowork, unattended); device tests T1–T9 on TV, iPhone and Android app', 'التَّثْبِيتُ وَتَجَارِبُ الأَجْهِزَةِ', D(2026,12,24), D(2026,12,31), 'now', True),
 ('M1', 'B0', 'Review gate', 'مُرَاجَعَةُ المَرْحَلَةِ', D(2027,1,1), D(2027,1,1), 'plan', True),
 ('P8', 'B0', 'Fixes from the tests; free brain options review (28 Dec)', 'الإِصْلَاحَاتُ', D(2027,1,2), D(2027,1,10), 'plan', True),
 ('P9', 'B0', 'Owner acceptance', 'قَبُولُ المَالِكِ', D(2027,1,11), D(2027,1,14), 'plan', True),
 ('M2', 'B0', 'B0 sign-off', 'إِقْفَالُ الخَطِّ صِفْر', D(2027,1,15), D(2027,1,15), 'plan', True),
 ('Q0', 'B5', 'B5 charter approved (CR-13), in parallel with B0', 'اعْتِمَادُ مِيثَاقِ الخَطِّ ٥', D(2026,12,23), D(2026,12,23), 'done', True),
 ('Q1', 'B5', 'LDC VPS bought (deal done 24 Dec); DNS on deploy day', 'عَرْضُ السِّعْرِ وَشِرَاءُ الخَادِمِ وَالنِّطَاقُ', D(2026, 12, 24), D(2026, 12, 24), 'done', True),
 ('Q4', 'B5', 'Sign-in: Face ID passkey, password, recovery codes (no server needed)', 'الدُّخُولُ بِبَصْمَةِ الوَجْهِ', D(2026, 12, 23), D(2026, 12, 24), 'done', False),
 ('Q2', 'B5', 'Deploy day (Sun 27 Dec): harden the server with deploy/vps/setup.sh', 'تَحْصِينُ الخَادِمِ', D(2026, 12, 27), D(2026, 12, 27), 'plan', True),
 ('Q3', 'B5', 'Encrypted tunnel PC ↔ server, HTTPS certificate', 'النَّفَقُ المُشَفَّرُ وَشَهَادَةُ HTTPS', D(2026, 12, 27), D(2026, 12, 28), 'plan', True),
 ('Q5', 'B5', 'Screen and archive through the tunnel (read-only first)', 'الشَّاشَةُ وَالأَرْشِيفُ عَبْرَ النَّفَقِ', D(2026, 12, 29), D(2027, 1, 1), 'plan', True),
 ('Q6', 'B5', 'Security tests (gate G1)', 'اخْتِبَارَاتُ الأَمَانِ', D(2027, 1, 2), D(2027, 1, 5), 'plan', True),
 ('Q7', 'B5', 'Owner acceptance outside the house (after B0 sign-off)', 'قَبُولُ المَالِكِ خَارِجَ البَيْتِ', D(2027,1,16), D(2027,1,17), 'plan', True),
 ('M3', 'B5', 'B5 go-live', 'تَشْغِيلُ الخَطِّ ٥', D(2027,1,18), D(2027,1,18), 'plan', True),
 ('X0', 'B6', 'B6 approved (CR-17): Chrome extension instead of TV and phone at work', 'اعْتِمَادُ الخَطِّ ٦: إِضَافَةُ كُرُومْ', D(2026,12,24), D(2026,12,24), 'done', True),
 ('X1', 'B6', 'Extension code and tests: device key, tasks feed, side panel, fill the box', 'كُودُ الإِضَافَةِ وَاخْتِبَارَاتُهَا', D(2026,12,24), D(2026,12,24), 'done', True),
 ('X2', 'B6', 'Developer-mode test on the work PC with WhatsApp Web (owner)', 'تَجْرِبَتُهَا عَلَى حَاسُوبِ العَمَلِ', D(2026,12,27), D(2026,12,29), 'plan', False),
 ('X3', 'B6', 'No Web Store: tasks tab (no install) + the swipe app PWA for every device (CR-20)', 'تَبْوِيبُ المَهَامِّ وَتَطْبِيقُ السَّحْبِ', D(2026,12,24), D(2026,12,25), 'done', False),
 ('X4', 'B6', 'Live through B5: device key, real tasks feed at work', 'التَّشْغِيلُ عَبْرَ الخَطِّ ٥', D(2027, 1, 6), D(2027, 1, 8), 'plan', True),
 ('X5', 'B6', 'Owner acceptance at work (after B0 sign-off)', 'قَبُولُ المَالِكِ فِي العَمَلِ', D(2027,1,16), D(2027,1,17), 'plan', True),
 ('M4', 'B6', 'B6 go-live', 'تَشْغِيلُ الخَطِّ ٦', D(2027,1,18), D(2027,1,18), 'plan', True),
]
span = (END - START).days + 1
pct = lambda d: 100 * (d - START).days / span
fmt = lambda d: d.strftime('%d %b')

# ---------- mermaid markdown (renders on GitHub, also on old iPhones) ----------
md = ["# Critical path · المَسَارُ الحَرِجُ", "",
      f"*Status date: {fmt(TODAY)} {TODAY.year}. Done and in-progress bars are actual; later bars are the proposed plan, B5 was approved on 23 Dec to run in parallel with B0.*", "",
      "```mermaid", "gantt", "  dateFormat YYYY-MM-DD", "  axisFormat %d %b", "  todayMarker stroke-width:3px,stroke:#d4af37"]
SEC_EN = {'B0': 'B0 · WhatsApp, voice, TV, Siri', 'B5': 'B5 · whatsupsalma.crocobite.com', 'B6': 'B6 · Chrome extension at work'}
for ph in ('B0', 'B5', 'B6'):
    md.append(f"  section {SEC_EN[ph]}")
    for (i, p, en, ar, s, e, st, cr) in T:
        if p != ph: continue
        tags = [t for t in (('done' if st == 'done' else 'active' if st == 'now' else ''), ('crit' if cr else ''), ('milestone' if i.startswith('M') else '')) if t]
        dur = '0d' if i.startswith('M') else f"{(e - s).days + 1}d"
        md.append(f"  {en.replace(':', ' -')} :{', '.join(tags + [i])}, {s.isoformat()}, {dur}")
md += ["```", "", "| # | Task | المُهِمَّةُ | Dates | State | Critical |", "|---|---|---|---|---|---|"]
for (i, p, en, ar, s, e, st, cr) in T:
    md.append(f"| {i} | {en} | {ar} | {fmt(s)}{'' if s == e else ' – ' + fmt(e)} | {dict(done='✅ done', now='🔶 in progress', plan='⏳ planned')[st]} | {'●' if cr else ''} |")
md += ["", "**Why this is the critical path:** every B0 task after the first device test waits for the one before it, and the 15 Jan sign-off waits for owner acceptance on the real TV and iPhone. B5 runs in parallel (owner's decision, 23 Dec). Its own critical path is the server: quote and purchase → hardening → tunnel → screen through the tunnel → security tests. The sign-in work (Q4) needs no server and has float. Owner acceptance of B5 is placed after B0 sign-off, so the two acceptance tests do not compete for the owner's time. B6 (the Chrome extension, CR-17, 24 Dec) is coded already; going live needs the B5 tunnel (Q5), so it shares B5's critical path. The Web Store review and the developer-mode test run beside it with float.",
       "", "**لِمَاذَا هَذَا هُوَ المَسَارُ الحَرِجُ:** كُلُّ مُهِمَّةٍ بَعْدَ أَوَّلِ تَجْرِبَةٍ تَنْتَظِرُ الَّتِي قَبْلَهَا، وَإِقْفَالُ الخَطِّ «صِفْر» فِي ١٥ يَنَايِرَ يَنْتَظِرُ قَبُولَكَ عَلَى التِّلْفَازِ وَالآيْفُونِ. وَالخَطُّ ٥ يَسِيرُ مُوَازِيًا، وَمَسَارُهُ الحَرِجُ هُوَ الخَادِمُ: الشِّرَاءُ ثُمَّ التَّحْصِينُ ثُمَّ النَّفَقُ ثُمَّ الاخْتِبَارُ؛ وَقَبُولُكَ لَهُ بَعْدَ إِقْفَالِ «صِفْر». وَالخَطُّ ٦، أَيْ إِضَافَةُ كُرُومْ، مَكْتُوبٌ الآنَ، وَتَشْغِيلُهُ يَنْتَظِرُ نَفَقَ الخَطِّ ٥، فَمَسَارُهُ الحَرِجُ مَسَارُهُ؛ وَمُرَاجَعَةُ المَتْجَرِ وَتَجْرِبَةُ وَضْعِ المُطَوِّرِ بِجَانِبِهِ لَهُمَا فُسْحَةٌ.", ""]
open(os.path.join(PM, 'critical-path.md'), 'w', encoding='utf8').write('\n'.join(md))

# ---------- static HTML for the artifact ----------
months = [(D(2026,12,19), 'Dec'), (D(2027,1,1), 'Jan'), (D(2027,2,1), 'Feb')]
rows = []
cur = None
for (i, p, en, ar, s, e, st, cr) in T:
    if p != cur:
        cur = p
        rows.append(f'<div class="sec">{ {"B0": "B0 · الوَاتْسَاب، وَالصَّوْتُ، وَالتِّلْفَازُ، وَسِيرِي — حَتَّى ١٥ يَنَايِرَ", "B5": "B5 · whatsupsalma.crocobite.com — مُوَازِيًا لِـ«صِفْر»", "B6": "B6 · إِضَافَةُ كُرُومْ فِي العَمَلِ — بَدَلَ التِّلْفَازِ وَالهَاتِفِ"}[p] }</div>')
    left, width = pct(s), max(100 * ((e - s).days + 1) / span, 1.2)
    ms = i.startswith('M')
    bar = f'<i class="ms" style="inset-inline-start:{left:.2f}%"></i>' if ms else f'<i class="b {st}{" cr" if cr else ""}" style="inset-inline-start:{left:.2f}%;width:{width:.2f}%"></i>'
    rows.append(f'<div class="r"><div class="n"><b>{html.escape(ar)}</b><span>{html.escape(en)}</span><em>{fmt(s)}{"" if s == e else " – " + fmt(e)}</em></div><div class="t">{bar}</div></div>')
ticks = ''.join(f'<span style="inset-inline-start:{pct(d):.2f}%">{n}</span>' for d, n in months if START <= d <= END)
today = f'<b class="today" style="inset-inline-start:{pct(TODAY):.2f}%"></b>'
done = sum(1 for t in T if t[6] == 'done'); total = len(T)
page = f'''<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Salma critical path · المسار الحرج</title>
<meta name="claude:search" content="A bilingual Arabic-first critical path chart for the Salma WhatsApp assistant project, from the research day to baseline 0 sign-off and the proposed web baseline B5 on a subdomain. Horizontal timeline bars in gold on a dark ground, with done, in-progress, planned and critical tasks and milestone diamonds. A Gantt chart.">
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700&family=Amiri:wght@700&display=swap" rel="stylesheet">
<style>
:root{{color-scheme:dark;--bg:#06080c;--ink:#f1f5f9;--mut:#94a3b8;--gold:#d4af37;--hi:#fbbf24;--line:rgba(212,175,55,.22);--red:#f43f5e}}
*{{box-sizing:border-box;min-width:0}}
body{{margin:0;background:var(--bg);color:var(--ink);font:16px/1.7 Cairo,Tahoma,sans-serif;overflow-x:clip}}
.w{{max-width:1240px;margin:0 auto;padding:22px 18px 40px}}
h1{{font:700 clamp(30px,5vw,48px)/1.15 Amiri,serif;color:var(--gold);margin:0 0 6px}}
.lead{{color:var(--mut);margin:0 0 16px;max-width:70ch}}
.k{{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 18px}}
.k div{{border:1px solid var(--line);border-radius:14px;padding:10px 16px;background:rgba(255,255,255,.03)}}
.k b{{display:block;font-size:28px;color:var(--hi);line-height:1.2}}
.lg{{display:flex;flex-wrap:wrap;gap:14px;color:var(--mut);font-size:14px;margin-bottom:10px}}
.lg i{{display:inline-block;width:22px;height:10px;border-radius:5px;vertical-align:middle;margin-inline-end:6px}}
.chart{{border:1px solid var(--line);border-radius:16px;padding:10px 12px;background:rgba(255,255,255,.02)}}
.ax,.t{{position:relative}}
.ax{{height:24px;margin-inline-start:38%;color:var(--mut);font-size:13px}}
.ax span{{position:absolute;top:0}}
.sec{{color:var(--gold);font-weight:700;margin:14px 0 4px;border-bottom:1px solid var(--line);padding-bottom:4px}}
.r{{display:grid;grid-template-columns:38% 62%;align-items:center;min-height:46px;border-bottom:1px solid rgba(255,255,255,.04)}}
.n{{padding-inline-end:10px;font-size:14px;line-height:1.35}}
.n b{{display:block;font-size:15px}} .n span{{color:var(--mut);font-size:12.5px}} .n em{{font-style:normal;color:var(--hi);font-size:12.5px;margin-inline-start:6px}}
.t{{height:30px;background:repeating-linear-gradient(to left,transparent 0 calc(100%/8 - 1px),rgba(255,255,255,.04) 0 calc(100%/8))}}
.b{{position:absolute;top:8px;height:14px;border-radius:7px}}
.b.done{{background:#5eead4}} .b.now{{background:var(--hi)}} .b.plan{{background:rgba(148,163,184,.45)}}
.b.cr{{box-shadow:0 0 0 2px var(--red)}}
.ms{{position:absolute;top:7px;width:16px;height:16px;background:var(--gold);transform:translateX(50%) rotate(45deg)}}
.today{{position:absolute;top:0;bottom:0;width:2px;background:var(--hi)}}
.tl{{position:relative;margin-inline-start:38%;height:10px}}
.why{{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:14px;margin-top:20px}}
.why div{{border:1px solid var(--line);border-radius:14px;padding:14px 16px}}
.why h2{{margin:0 0 6px;font-size:19px;color:var(--hi)}}
.why p{{margin:0;color:var(--mut)}}
@media(max-width:700px){{.r{{grid-template-columns:44% 56%}}.ax,.tl{{margin-inline-start:44%}}.n span{{display:none}}}}
</style></head><body><div class="w">
<h1>المَسَارُ الحَرِجُ لِمَشْرُوعِ سَلْمَى</h1>
<p class="lead">مِنْ يَوْمِ البَحْثِ (١٩ دِيسَمْبِرَ) إِلَى إِقْفَالِ الخَطِّ «صِفْر» (١٥ يَنَايِرَ)، ثُمَّ الخَطُّ ٥ المُعْتَمَدُ (مُوَازِيًا): سَلْمَى عَلَى <span dir="ltr">whatsupsalma.crocobite.com</span>. الأَشْرِطَةُ المُنْجَزَةُ فِعْلِيَّةٌ، وَالبَاقِي خُطَّةٌ.</p>
<div class="k"><div><b>{done}/{total}</b>مُنْجَزَةٌ</div><div><b>٢٣ يَوْمًا</b>إِلَى إِقْفَالِ «صِفْر»</div><div><b>١٨ يَنَايِرَ</b>تَشْغِيلُ الخَطِّ ٥</div></div>
<div class="lg"><span><i style="background:#5eead4"></i>مُنْجَزٌ</span><span><i style="background:#fbbf24"></i>جَارٍ</span><span><i style="background:rgba(148,163,184,.45)"></i>مُخَطَّطٌ</span><span><i style="background:transparent;box-shadow:0 0 0 2px #f43f5e"></i>عَلَى المَسَارِ الحَرِجِ</span><span>◆ مَعْلَمٌ</span><span><i style="background:#fbbf24;width:3px"></i>اليَوْمَ</span></div>
<div class="chart"><div class="ax">{ticks}</div><div class="tl">{''}</div>
{''.join(rows)}
</div>
<div class="why">
<div><h2>لِمَاذَا هَذَا المَسَارُ حَرِجٌ</h2><p>كُلُّ مُهِمَّةٍ بَعْدَ أَوَّلِ تَجْرِبَةٍ تَنْتَظِرُ الَّتِي قَبْلَهَا، وَالإِقْفَالُ يَنْتَظِرُ قَبُولَكَ عَلَى التِّلْفَازِ وَالآيْفُونِ. فَكُلُّ يَوْمِ تَأْخِيرٍ فِي التَّجَارِبِ يُؤَخِّرُ الخَطَّ ٥ يَوْمًا. وَالمُهِمَّةُ الوَحِيدَةُ ذَاتُ الهَامِشِ كَانَتْ P3.</p></div>
<div><h2>أَقْرَبُ خُطْوَةٍ تُحَرِّكُ المَسَارَ</h2><p>دَمْجُ ٥ ثُمَّ ٧ (وَ٦ مَتَى شِئْتَ)، ثُمَّ بِنَاءُ نُسْخَةٍ جَدِيدَةٍ وَتَثْبِيتُهَا. بِغَيْرِهَا لَا تَبْدَأُ تَجَارِبُ الآيْفُونِ وَالتِّلْفَازِ.</p></div>
<div><h2>الخَطُّ ٥ مُوَازِيًا</h2><p>اعْتَمَدْتَهُ فِي ٢٣ دِيسَمْبِرَ. أَوَّلُ مَا يَنْتَظِرُكَ فِيهِ: عَرْضُ سِعْرٍ مِنْ Link Datacenter. وَالدُّخُولُ بِالبَصْمَةِ يُبْنَى فِي الأَثْنَاءِ بِلَا خَادِمٍ. وَقَبُولُكَ لَهُ بَعْدَ ١٥ يَنَايِرَ، حَتَّى لَا يَتَزَاحَمَ مَعَ تَجَارِبِ «صِفْر».</p></div>
</div>
<p class="lead" style="margin-top:18px">النُّسْخَةُ الَّتِي تُفْتَحُ عَلَى أَيِّ آيْفُونٍ: <span dir="ltr">docs/pm/critical-path.md</span> فِي المُسْتَوْدَعِ.</p>
</div></body></html>'''
page = page.replace('<div class="tl"></div>', f'<div class="tl">{today}</div>')
open(os.path.join(PM, 'critical-path.html'), 'w', encoding='utf8').write(page)
print('ok')
