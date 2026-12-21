# Windows installer · المُثَبِّتُ لِـ«وِينْدُوز»

Step-by-step with pictures: [setup.html](setup.html) on the project site.

## English

1. Download **Salma-Assistant-Setup** from the latest successful run of the [Windows installer workflow](https://github.com/CROCOBITE/claude-whatsapp-for-arabic-speakers/actions/workflows/windows-installer.yml) (Artifacts, sign in to GitHub), and extract the zip. The workflow runs only by hand, and publishes a `windows-preview` release only when asked.
2. Run it. Windows SmartScreen warns because the file is not signed: click **More info → Run anyway**. No administrator rights are needed; Node and ffmpeg are included.
3. The control panel opens in your browser (`http://127.0.0.1:8790`). Enter your WhatsApp number with the country code and your name, then **Save and start**.
4. On your phone: WhatsApp → Settings → Linked devices → Link a device → **Link with phone number instead**, and type the 8-character code shown on the panel (it renews about every 30 s). Or scan the QR shown below it.
5. When the status says **connected**, the assistant is running. Keep the black window open; closing it stops the assistant.
6. Windows Firewall may ask about Node.js the first time: allow **private networks** so the TV can open the screen link shown on the panel.

Your session, messages and settings are stored in `%LOCALAPPDATA%\SalmaAssistant\.whatsapp`, and stay there after an uninstall. The installer is built by `.github/workflows/windows-installer.yml` from `windows/installer.iss`; the panel is `windows/app.mjs`.

From source on any system: `node windows/app.mjs` after `npm install`.

## العَرَبِيَّةُ

١. نَزِّلْ **Salma-Assistant-Setup.exe** مِنْ صَفْحَةِ الإِصْدَارَاتِ (Releases)، الإِصْدَارِ التَّجْرِيبِيِّ `windows-preview`.
٢. شَغِّلْهُ. يُحَذِّرُكَ «وِينْدُوز» لِأَنَّ المِلَفَّ غَيْرُ مُوَقَّعٍ، فَاضْغَطْ **More info** ثُمَّ **Run anyway**. وَلَا يَحْتَاجُ إِلَى صَلَاحِيَّاتِ المُدِيرِ، وَفِيهِ «نُود» وَ«إِفْ إِفْ إِمْبِيج».
٣. تَفْتَحُ لَوْحَةُ التَّحَكُّمِ فِي المُتَصَفِّحِ، فَاكْتُبْ رَقْمَكَ بِرَمْزِ البَلَدِ وَاسْمَكَ، ثُمَّ «احْفَظْ وَابْدَأْ».
٤. فِي هَاتِفِكَ: الوَاتْسَاب ← الإِعْدَادَاتُ ← الأَجْهِزَةُ المُرْتَبِطَةُ ← رَبْطُ جِهَازٍ ← «الرَّبْطُ بِرَقْمِ الهَاتِفِ»، وَاكْتُبِ الرَّمْزَ الظَّاهِرَ فِي اللَّوْحَةِ، أَوِ امْسَحِ الصُّورَةَ.
٥. إِذَا صَارَتِ الحَالَةُ «مُتَّصِلٌ» فَالمُسَاعِدُ يَعْمَلُ. وَأَبْقِ النَّافِذَةَ السَّوْدَاءَ مَفْتُوحَةً.
٦. إِذَا سَأَلَكَ جِدَارُ الحِمَايَةِ عَنْ «Node.js» فَاسْمَحْ لِلشَّبَكَاتِ الخَاصَّةِ، لِيَفْتَحَ التِّلْفَازُ رَابِطَ الشَّاشَةِ.
