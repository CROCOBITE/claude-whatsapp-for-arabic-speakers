// Arabic pages for the sign-in gate. One stylesheet, no inline script (the CSP
// allows /static/client.js only), ES5 so an iPhone 11 on an older iOS works.

const STYLE = `
:root{--bg:#06080c;--ink:#f1f5f9;--mut:#94a3b8;--gold:#d4af37;--hi:#fbbf24;--line:rgba(212,175,55,.25);--bad:#f43f5e;--ok:#5eead4}
*{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.8 "Noto Naskh Arabic",Tahoma,sans-serif}
main{max-width:460px;margin:0 auto;padding:32px 18px calc(32px + env(safe-area-inset-bottom))}
h1{font-family:Amiri,serif;color:var(--gold);font-size:34px;margin:0 0 4px;line-height:1.3}
p{margin:8px 0}.mut{color:var(--mut);font-size:15px}
.card{border:1px solid var(--line);border-radius:18px;padding:20px;margin:18px 0;background:rgba(255,255,255,.03)}
button{display:block;width:100%;min-height:56px;margin:12px 0 0;border:0;border-radius:14px;background:var(--gold);color:#06080c;font:700 19px Tahoma,sans-serif;cursor:pointer;-webkit-appearance:none}
button.ghost{background:transparent;color:var(--ink);border:1px solid var(--line)}
button:focus-visible,input:focus-visible{outline:3px solid var(--hi);outline-offset:2px}
label{display:block;margin:12px 0 4px}
input{width:100%;min-height:52px;padding:10px 14px;border-radius:12px;border:1px solid var(--line);background:#0d1117;color:var(--ink);font:17px Tahoma,sans-serif;direction:ltr;text-align:left}
.err{color:var(--bad)}.ok{color:var(--ok)}
.codes{direction:ltr;font:600 20px Consolas,monospace;display:grid;grid-template-columns:1fr 1fr;gap:8px;text-align:center}
.codes span{border:1px solid var(--line);border-radius:10px;padding:8px}
[hidden]{display:none!important}
`

function shell(title: string, page: string, body: string): string {
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow">
<title>${title}</title><style>${STYLE}</style></head>
<body data-page="${page}"><main>
<h1>مُسَاعِدُ سَلْمَى</h1>
${body}
<p class="mut">رَسَائِلُكَ عَلَى حَاسُوبِ البَيْتِ وَحْدَهُ؛ هَذَا البَابُ لَا يَحْفَظُ شَيْئًا مِنْهَا.</p>
</main><script src="/static/client.js"></script></body></html>`
}

export function loginPage(o: { notSetUp?: boolean; passkeys?: boolean; locked?: number }): string {
  if (o.notSetUp) return shell('سَلْمَى', 'none', `<div class="card"><p>لَمْ يُعَدَّ البَابُ بَعْدُ. شَغِّلْ <span dir="ltr">npm run init</span> عَلَى الخَادِمِ، وَافْتَحِ الرَّابِطَ الَّذِي يَظْهَرُ.</p></div>`)
  return shell('الدُّخُولُ · سَلْمَى', 'login', `
<p class="mut">الدُّخُولُ إِلَى شَاشَتِكَ وَأَرْشِيفِكَ مِنْ أَيِّ مَكَانٍ.</p>
<p class="err" id="msg" role="alert"${o.locked ? '' : ' hidden'}>${o.locked ? `مُحَاوَلَاتٌ خَاطِئَةٌ كَثِيرَةٌ. انْتَظِرْ ${o.locked} دَقِيقَةً.` : ''}</p>
<div class="card"${o.passkeys ? '' : ' hidden'}>
  <button id="pk" type="button">ادْخُلْ بِبَصْمَةِ الوَجْهِ</button>
  <p class="mut" id="nopk" hidden>هَذَا المُتَصَفِّحُ لَا يَدْعَمُ البَصْمَةَ؛ اسْتَعْمِلْ كَلِمَةَ المُرُورِ وَرَمْزَ الاسْتِرْدَادِ.</p>
</div>
<div class="card">
  <p><b>بِلَا بَصْمَةٍ:</b> كَلِمَةُ المُرُورِ وَرَمْزُ اسْتِرْدَادٍ وَاحِدٌ مِنَ الوَرَقَةِ. يُسْتَعْمَلُ كُلُّ رَمْزٍ مَرَّةً وَاحِدَةً.</p>
  <form id="pwf">
    <label for="pw">كَلِمَةُ المُرُورِ</label><input id="pw" type="password" autocomplete="current-password" required>
    <label for="code">رَمْزُ الاسْتِرْدَادِ</label><input id="code" autocomplete="one-time-code" autocapitalize="characters" placeholder="ABCD-2345" required>
    <button type="submit" class="ghost">ادْخُلْ</button>
  </form>
</div>`)
}

export function setupPage(o: { step: 'password' | 'bad' }): string {
  if (o.step === 'bad') return shell('الإِعْدَادُ · سَلْمَى', 'none', `<div class="card"><p class="err">رَابِطُ الإِعْدَادِ غَيْرُ صَحِيحٍ أَوِ انْتَهَى (صَالِحٌ ٣٠ دَقِيقَةً، مَرَّةً وَاحِدَةً). شَغِّلْ <span dir="ltr">npm run init</span> مِنْ جَدِيدٍ.</p></div>`)
  return shell('الإِعْدَادُ · سَلْمَى', 'setup', `
<p class="mut">إِعْدَادٌ مَرَّةً وَاحِدَةً، فِي ثَلَاثِ خُطُوَاتٍ.</p>
<p class="err" id="msg" role="alert" hidden></p>
<div class="card" id="s1">
  <p><b>١. كَلِمَةُ مُرُورٍ</b> — ١٢ حَرْفًا عَلَى الأَقَلِّ. جُمْلَةٌ تَحْفَظُهَا أَسْهَلُ وَأَقْوَى.</p>
  <form id="pwf">
    <label for="pw">كَلِمَةُ المُرُورِ</label><input id="pw" type="password" autocomplete="new-password" minlength="12" required>
    <label for="pw2">أَعِدْهَا</label><input id="pw2" type="password" autocomplete="new-password" minlength="12" required>
    <button type="submit">احْفَظْ</button>
  </form>
</div>
<div class="card" id="s2" hidden>
  <p><b>٢. بَصْمَةُ الوَجْهِ</b> — اضْغَطْ وَوَجِّهِ الآيْفُونَ إِلَى وَجْهِكَ. تَحْتَاجُ iOS 16 أَوْ أَحْدَثَ.</p>
  <button id="pk" type="button">أَضِفْ بَصْمَةَ الوَجْهِ</button>
  <button id="skip" type="button" class="ghost">تَخَطَّ الآنَ (تُضَافُ لَاحِقًا)</button>
</div>
<div class="card" id="s3" hidden>
  <p><b>٣. رُمُوزُ الاسْتِرْدَادِ</b> — اكْتُبْهَا عَلَى وَرَقَةٍ وَاحْفَظْهَا فِي البَيْتِ. تَظْهَرُ مَرَّةً وَاحِدَةً، وَكُلُّ رَمْزٍ يُسْتَعْمَلُ مَرَّةً.</p>
  <div class="codes" id="codes"></div>
  <button id="done" type="button">كَتَبْتُهَا</button>
</div>`)
}

export function homePage(o: { passkeys: number; codesLeft: number; devices?: number }): string {
  return shell('حِسَابُكَ · سَلْمَى', 'account', `
<p class="ok">دَخَلْتَ ✓</p>
<p class="err" id="msg" role="alert" hidden></p>
<div class="card">
  <p>بَصَمَاتُ الوَجْهِ المَحْفُوظَةُ: <b>${o.passkeys}</b> · رُمُوزُ الاسْتِرْدَادِ البَاقِيَةُ: <b>${o.codesLeft}</b></p>
  <p class="mut">شَاشَةُ سَلْمَى تَظْهَرُ هُنَا بَعْدَ وَصْلِ حَاسُوبِ البَيْتِ (الحُزْمَةُ ٥.٥).</p>
  <button id="pk" type="button" class="ghost">أَضِفْ بَصْمَةَ وَجْهٍ</button>
  <button id="rc" type="button" class="ghost">رُمُوزُ اسْتِرْدَادٍ جَدِيدَةٌ</button>
  <div class="codes" id="codes" hidden></div>
  <p>إِضَافَاتُ كُرُومْ المَرْبُوطَةُ: <b>${o.devices ?? 0}</b></p>
  <button id="dev" type="button" class="ghost">ارْبِطْ إِضَافَةَ كُرُومْ (مِفْتَاحٌ ٩٠ يَوْمًا)</button>
  <p id="devkey" class="codes" style="grid-template-columns:1fr;font-size:14px;word-break:break-all" hidden></p>
  <button id="devoff" type="button" class="ghost">افْصِلْ كُلَّ الإِضَافَاتِ</button>
  <button id="out" type="button" class="ghost">اخْرُجْ</button>
  <button id="outall" type="button" class="ghost">أَخْرِجْ كُلَّ الأَجْهِزَةِ</button>
</div>`)
}

export const CLIENT_JS = `(function () {
  var page = document.body.getAttribute('data-page');
  function $(id) { return document.getElementById(id); }
  function msg(t, ok) { var m = $('msg'); if (!m) return; m.hidden = !t; m.className = ok ? 'ok' : 'err'; m.textContent = t || ''; }
  function post(url, data, done) {
    var x = new XMLHttpRequest();
    x.open('POST', url, true);
    x.setRequestHeader('Content-Type', 'application/json'); x.setRequestHeader('X-Salma', '1');
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      var j = {}; try { j = JSON.parse(x.responseText || '{}'); } catch (e) {}
      done(x.status, j);
    };
    x.send(JSON.stringify(data || {}));
  }
  // base64url <-> ArrayBuffer
  function b2a(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
    var bin = atob(s), u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u.buffer;
  }
  function a2b(buf) {
    var u = new Uint8Array(buf), s = '';
    for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
    return btoa(s).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
  }
  var canPk = !!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.create);
  function register(base, done) {
    post(base + '/options', {}, function (st, j) {
      if (st !== 200) return done(false);
      var o = j.options;
      o.challenge = b2a(o.challenge); o.user.id = b2a(o.user.id);
      if (o.excludeCredentials) for (var i = 0; i < o.excludeCredentials.length; i++) o.excludeCredentials[i].id = b2a(o.excludeCredentials[i].id);
      navigator.credentials.create({ publicKey: o }).then(function (c) {
        var r = { id: c.id, rawId: a2b(c.rawId), type: c.type, clientExtensionResults: {},
          response: { clientDataJSON: a2b(c.response.clientDataJSON), attestationObject: a2b(c.response.attestationObject),
            transports: c.response.getTransports ? c.response.getTransports() : [] } };
        if (c.authenticatorAttachment) r.authenticatorAttachment = c.authenticatorAttachment;
        post(base + '/verify', { challengeId: j.challengeId, response: r, label: 'iPhone' }, function (s2) { done(s2 === 200); });
      }, function () { done(false); });
    });
  }
  function signInPasskey() {
    msg('');
    post('/auth/passkey/options', {}, function (st, j) {
      if (st === 429) return msg('مُحَاوَلَاتٌ خَاطِئَةٌ كَثِيرَةٌ. انْتَظِرْ ' + j.minutes + ' دَقِيقَةً.');
      if (st !== 200) return msg('تَعَذَّرَ الدُّخُولُ الآنَ.');
      var o = j.options; o.challenge = b2a(o.challenge);
      if (o.allowCredentials) for (var i = 0; i < o.allowCredentials.length; i++) o.allowCredentials[i].id = b2a(o.allowCredentials[i].id);
      navigator.credentials.get({ publicKey: o }).then(function (c) {
        var r = { id: c.id, rawId: a2b(c.rawId), type: c.type, clientExtensionResults: {},
          response: { clientDataJSON: a2b(c.response.clientDataJSON), authenticatorData: a2b(c.response.authenticatorData),
            signature: a2b(c.response.signature), userHandle: c.response.userHandle ? a2b(c.response.userHandle) : undefined } };
        if (c.authenticatorAttachment) r.authenticatorAttachment = c.authenticatorAttachment;
        post('/auth/passkey/verify', { challengeId: j.challengeId, response: r }, function (s2) {
          if (s2 === 200) location.href = '/'; else msg('لَمْ تُقْبَلِ البَصْمَةُ. جَرِّبْ مَرَّةً أُخْرَى.');
        });
      }, function () { msg('أُلْغِيَتِ البَصْمَةُ.'); });
    });
  }
  function showCodes(codes) {
    var c = $('codes'); c.hidden = false; c.innerHTML = '';
    for (var i = 0; i < codes.length; i++) { var s = document.createElement('span'); s.textContent = codes[i]; c.appendChild(s); }
  }
  if (page === 'login') {
    if ($('pk')) { if (!canPk) { $('pk').hidden = true; $('nopk').hidden = false; } else $('pk').onclick = signInPasskey; }
    $('pwf').onsubmit = function (e) {
      e.preventDefault(); msg('');
      post('/auth/password', { password: $('pw').value, code: $('code').value }, function (st, j) {
        if (st === 200) { location.href = '/'; return; }
        $('pw').value = '';
        if (st === 429) msg('مُحَاوَلَاتٌ خَاطِئَةٌ كَثِيرَةٌ. انْتَظِرْ ' + j.minutes + ' دَقِيقَةً.');
        else msg('كَلِمَةُ المُرُورِ أَوْ رَمْزُ الاسْتِرْدَادِ غَيْرُ صَحِيحٍ.');
      });
    };
  }
  if (page === 'setup') {
    $('pwf').onsubmit = function (e) {
      e.preventDefault(); msg('');
      if ($('pw').value !== $('pw2').value) return msg('الكَلِمَتَانِ غَيْرُ مُتَطَابِقَتَيْنِ.');
      post('/setup/password', { password: $('pw').value }, function (st, j) {
        if (st !== 200) return msg(j.error === 'short' ? 'اكْتُبْ ١٢ حَرْفًا عَلَى الأَقَلِّ.' : 'كَلِمَةُ المُرُورِ ضَعِيفَةٌ؛ اخْتَرْ غَيْرَهَا.');
        $('s1').hidden = true; $('s2').hidden = false;
        if (!canPk) { $('pk').hidden = true; msg('هَذَا المُتَصَفِّحُ لَا يَدْعَمُ البَصْمَةَ؛ تَخَطَّ الآنَ.'); }
      });
    };
    function finish() {
      post('/setup/finish', {}, function (st, j) {
        if (st !== 200) return msg('تَعَذَّرَ الإِنْهَاءُ. افْتَحْ رَابِطَ الإِعْدَادِ مِنْ جَدِيدٍ.');
        $('s2').hidden = true; $('s3').hidden = false; showCodes(j.codes);
      });
    }
    $('pk').onclick = function () { msg(''); register('/setup/passkey', function (ok) { if (ok) finish(); else msg('لَمْ تُحْفَظِ البَصْمَةُ. جَرِّبْ مَرَّةً أُخْرَى أَوْ تَخَطَّ.'); }); };
    $('skip').onclick = finish;
    $('done').onclick = function () { location.href = '/'; };
  }
  if (page === 'account') {
    $('pk').onclick = function () { register('/account/passkey', function (ok) { if (ok) location.reload(); else msg('لَمْ تُحْفَظِ البَصْمَةُ.'); }); };
    if (!canPk) $('pk').hidden = true;
    $('rc').onclick = function () { post('/account/recovery', {}, function (st, j) { if (st === 200) { showCodes(j.codes); msg('الرُّمُوزُ القَدِيمَةُ لَمْ تَعُدْ تَعْمَلُ. اكْتُبِ الجَدِيدَةَ.', true); } }); };
    $('dev').onclick = function () { post('/account/device', { label: 'Chrome' }, function (st, j) { if (st !== 200) return msg('تَعَذَّرَ إِنْشَاءُ المِفْتَاحِ.'); var k = $('devkey'); k.hidden = false; k.textContent = j.key; msg('انْسَخْ هَذَا المِفْتَاحَ إِلَى الإِضَافَةِ الآنَ؛ لَنْ يَظْهَرَ مَرَّةً أُخْرَى.', true); }); };
    $('devoff').onclick = function () { post('/account/device/revoke', { id: '*' }, function () { location.reload(); }); };
    $('out').onclick = function () { post('/auth/logout', {}, function () { location.href = '/login'; }); };
    $('outall').onclick = function () { post('/account/signout-all', {}, function () { location.href = '/login'; }); };
  }
})();`
