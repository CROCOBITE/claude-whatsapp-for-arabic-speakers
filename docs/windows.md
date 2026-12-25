# Windows installer · المُثَبِّتُ لِـ«وِينْدُوز»

Step-by-step with pictures: [setup.html](setup.html) on the project site.

## English

1. Download **Salma-Assistant-Setup** from the latest successful run of the [Windows installer workflow](https://github.com/CROCOBITE/claude-whatsapp-for-arabic-speakers/actions/workflows/windows-installer.yml) (Artifacts, sign in to GitHub), and extract the zip. The workflow runs only by hand, and publishes a `windows-preview` release only when asked.
2. Run it. Windows SmartScreen warns because the file is not signed: click **More info → Run anyway**. No administrator rights are needed; Node and ffmpeg are included.
3. The control panel opens in your browser (`http://127.0.0.1:8790`). Enter your WhatsApp number with the country code and your name, then **Save and start**.
4. On your phone: WhatsApp → Settings → Linked devices → Link a device → **Link with phone number instead**, and type the 8-character code shown on the panel (it renews about every 30 s). Or scan the QR shown below it.
5. When the big card says **«سَلْمَى تَعْمَلُ»**, Salma is running. There is no black window: Salma runs in the background, and you can close the panel window. To stop her completely, open ⚙️ Settings → «أَغْلِقْ سَلْمَى تَمَامًا».
6. Windows Firewall may ask about Node.js the first time: allow **private networks** so the TV can open the screen link shown on the panel.

### After you are connected

- **Message archive:** click «أَرْشِيفُ الرَّسَائِلِ» on the panel (`http://127.0.0.1:8790/archive`): every chat and group, Arabic search with or without tashkeel, export of a chat. It stays on this computer.
- **TV or phone screen:** on the TV or phone (same home Wi-Fi) open the short address the panel shows (e.g. `http://192.168.1.20`), type the six-digit PIN once with the remote's number keys, and press OK (or tap) once so Salma can speak. Details: [tv.md](tv.md).
- **Salma speaks new messages** on the screen: the sender's name and the text, never groups; privacy mode («خصوصية» in your self-chat) says the name only.
- **The brain:** without a key nothing is drafted automatically (everything else works). For drafts on your Claude subscription with no key, see [assistant-brain.md](assistant-brain.md#claude-code-as-the-brain-no-api-key) (Haiku first, Opus for hard messages).
- **Privacy:** what leaves the computer, and where, is listed in [SECURITY.md](../SECURITY.md#where-your-data-goes-personal-assistant-build).

**Updating (CR-10).** When a newer build is on the `windows-preview` release, the panel shows **Update available**. Press **Update now**, then **Yes, update**: the panel downloads the installer from this repository's release only, checks its SHA-256 against `latest.json` on the same release, and runs it with a progress window. The panel closes for a few minutes (about 6) and opens again; WhatsApp stays linked. The release is created only when the owner runs the workflow with **publish**. Direct download, no sign-in: `https://github.com/CROCOBITE/claude-whatsapp-for-arabic-speakers/releases/download/windows-preview/Salma-Assistant-Setup.exe`.

**Phone (CR-11).** The panel shows a QR code of the screen link: point the iPhone camera at it and tap the link. The QR is made on the PC; the link is never sent anywhere.

Your session, messages and settings are stored in `%LOCALAPPDATA%\SalmaAssistant\.whatsapp`, and stay there after an uninstall. The installer is built by `.github/workflows/windows-installer.yml` from `windows/installer.iss`; the panel is `windows/app.mjs`.

From source on any system: `node windows/app.mjs` after `npm install`.

## العَرَبِيَّةُ

١. نَزِّلْ **Salma-Assistant-Setup** مِنْ آخِرِ تَشْغِيلٍ نَاجِحٍ لِسَيْرِ العَمَلِ «Windows installer» فِي «GitHub Actions» (قِسْمُ Artifacts)، ثُمَّ فُكَّ ضَغْطَهُ.
٢. شَغِّلْهُ. يُحَذِّرُكَ «وِينْدُوز» لِأَنَّ المِلَفَّ غَيْرُ مُوَقَّعٍ، فَاضْغَطْ **More info** ثُمَّ **Run anyway**. وَلَا يَحْتَاجُ إِلَى صَلَاحِيَّاتِ المُدِيرِ، وَفِيهِ «نُود» وَ«إِفْ إِفْ إِمْبِيج».
٣. تَفْتَحُ لَوْحَةُ التَّحَكُّمِ فِي المُتَصَفِّحِ، فَاكْتُبْ رَقْمَكَ بِرَمْزِ البَلَدِ وَاسْمَكَ، ثُمَّ «احْفَظْ وَابْدَأْ».
٤. فِي هَاتِفِكَ: الوَاتْسَاب ← الإِعْدَادَاتُ ← الأَجْهِزَةُ المُرْتَبِطَةُ ← رَبْطُ جِهَازٍ ← «الرَّبْطُ بِرَقْمِ الهَاتِفِ»، وَاكْتُبِ الرَّمْزَ الظَّاهِرَ فِي اللَّوْحَةِ، أَوِ امْسَحِ الصُّورَةَ.
٥. إِذَا قَالَتِ البِطَاقَةُ الكَبِيرَةُ «سَلْمَى تَعْمَلُ» فَهِيَ تَعْمَلُ فِي الخَلْفِيَّةِ، بِلَا نَافِذَةٍ سَوْدَاءَ. وَلِإِغْلَاقِهَا تَمَامًا: ⚙️ الإِعْدَادَاتُ ← «أَغْلِقْ سَلْمَى تَمَامًا».
٦. إِذَا سَأَلَكَ جِدَارُ الحِمَايَةِ عَنْ «Node.js» فَاسْمَحْ لِلشَّبَكَاتِ الخَاصَّةِ، لِيَفْتَحَ التِّلْفَازُ رَابِطَ الشَّاشَةِ.

### بَعْدَ الاتِّصَالِ

- **أَرْشِيفُ الرَّسَائِلِ:** زِرُّ «أَرْشِيفُ الرَّسَائِلِ» فِي اللَّوْحَةِ: كُلُّ المُحَادَثَاتِ وَالمَجْمُوعَاتِ، وَبَحْثٌ عَرَبِيٌّ بِالتَّشْكِيلِ وَبِدُونِهِ، وَتَصْدِيرُ المُحَادَثَةِ. وَيَبْقَى عَلَى حَاسُوبِكَ.
- **شَاشَةُ التِّلْفَازِ أَوِ الهَاتِفِ:** افْتَحِ العُنْوَانَ القَصِيرَ الظَّاهِرَ فِي اللَّوْحَةِ، وَأَدْخِلِ الرَّمْزَ ذَا السِّتَّةِ أَرْقَامٍ مَرَّةً وَاحِدَةً بِالرِّيمُوتِ، ثُمَّ اضْغَطْ «OK» أَوِ المِسِ الشَّاشَةَ لِتَتَكَلَّمَ سَلْمَى.
- **سَلْمَى تَنْطِقُ الرَّسَائِلَ الجَدِيدَةَ:** اسْمَ المُرْسِلِ وَالنَّصَّ، وَلَا تَنْطِقُ المَجْمُوعَاتِ.
- **العَقْلُ:** «Claude Code» بِاشْتِرَاكِكَ، «Haiku» أَوَّلًا وَ«Opus» لِلصَّعْبِ، بِلَا مِفْتَاحٍ.
- **الخُصُوصِيَّةُ:** مَا يَخْرُجُ مِنْ حَاسُوبِكَ وَإِلَى أَيْنَ مَذْكُورٌ فِي `SECURITY.md`.

**التَّحْدِيثُ:** إِذَا ظَهَرَ فِي اللَّوْحَةِ «يُوجَدُ تَحْدِيثٌ جَدِيدٌ»، فَاضْغَطْ «حَدِّثِ الآنَ» ثُمَّ «نَعَمْ، حَدِّثْ». يُنَزِّلُ البَرْنَامَجُ المُثَبِّتَ مِنْ صَفْحَةِ المَشْرُوعِ وَحْدَهَا، وَيَفْحَصُ بَصْمَتَهُ، ثُمَّ يُثَبِّتُهُ بِنَافِذَةِ تَقَدُّمٍ. تُغْلَقُ اللَّوْحَةُ بِضْعَ دَقَائِقَ ثُمَّ تُفْتَحُ، وَيَبْقَى الوَاتْسَاب مَرْبُوطًا.

**الهَاتِفُ:** وَجِّهْ كَامِيرَا الآيْفُونِ إِلَى رَمْزِ QR فِي اللَّوْحَةِ، وَالمِسِ الرَّابِطَ. لَا كِتَابَةَ.
