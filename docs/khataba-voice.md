# Khataba voice (Salma, orator style)

`voice-khataba.ts` turns a fully diacritized Classical Arabic script into an orator-style voice-over:

1. **Plan.** The script is split into phrases at Arabic punctuation (`،` `؛` `:` `.` `؟` `!` and line breaks). Each phrase ends on **waqf**, the way a reciter or khateeb stops:
   - a final short vowel or tanween becomes sukun: «الكِتَابُ» → «الكِتَابْ»
   - tanween al-fath is read as a long alif: «كِتَابًا» → «كِتَابَا»
   - ta marbuta is read as ha with sukun: «الرَّحْمَةُ» → «الرَّحْمَهْ»
2. **Synthesize.** Each phrase is voiced on its own, with the free Edge "Salma" voice (`ar-EG-SalmaNeural`, a little slower and lower than default) or with ElevenLabs. The free Edge service accepts only `speak`, `voice` and `prosody` in SSML, so pauses are made with real silence between phrases rather than `<break>`.
3. **Master.** The phrases are joined with pauses (comma 280 ms, colon or semicolon 420 ms, full stop or question 650 ms, line break 800 ms). An ffmpeg "broadcast" chain then gives a warm stereo radio sound.

It writes two files:

- `<name>.mp3`: stereo, for the TV dashboard and speakers.
- `<name>.ogg`: mono 48 kHz Opus, for WhatsApp voice notes, which are always mono.

## Use

```bash
npm install
node voice-khataba.ts "السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللهِ وَبَرَكَاتُهُ." ./voice-out
```

- Show the plan without making audio: `--plan`.
- ElevenLabs instead of Salma: `--provider elevenlabs`, with `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` set (`ELEVENLABS_MODEL_ID` is optional).

Requires ffmpeg. Behind an HTTPS proxy, the Edge voice also needs the optional `https-proxy-agent` package.

## Limits

- The voice reads what it is given. Write the script with full tashkeel and correct i'rab, following the `salma-tashkeel-5ataba` rules, before voicing it.
- Salma was not trained on Quran recitation. Waqf and pauses are reproduced, but madd lengths, ghunna, qalqala and ikhfa are not controlled precisely. The word of Majesty and Mushaf script are handled on the text side: see [voice-salma.md](voice-salma.md).
- The radio filter values are starting points. Tune them by ear on real Salma output.
