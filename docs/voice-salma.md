# Salma's voice: pronunciation

Salma is Microsoft's free neural voice (`ar-EG-SalmaNeural`). She cannot be
trained, and the free service accepts no phoneme tags, so everything we can
improve is done on the **text** before she reads it.

## What the text preparation does

| Rule | Source | Example |
| --- | --- | --- |
| Waqf: stop on sukun at the end of each phrase | Quranic waqf | «العِلْمِ.» → «العِلْمْ» |
| Tanween al-fath at a stop becomes a long alif | Quranic waqf | «كِتَابًا» → «كِتَابَا» |
| Ta marbuta at a stop is read as ha | Quranic waqf | «رَحْمَةٌ» → «رَحْمَهْ» |
| Pauses by punctuation (، ؛ . ؟) | khataba | real silence between phrases |
| The word of Majesty in one consistent spelling | Mushaf spelling | «اللهِ» → «اللَّٰهِ», «لله» → «لِلَّٰهِ», «اللهم» → «اللَّٰهُمَّ» |

The last rule exists because partial tashkeel («اللهِ» with no shadda) makes
the engine guess, and it can misread the Name. Choose the spelling that sounds
right by ear, in `config.json`:

```json
{ "voiceJalala": "mushaf" }
```

`mushaf` (default, «اللَّٰهِ»; chosen by ear on 2026-12-20 as the most
correct of the four) · `plain` («اللَّهِ») · `shadda` («اللّه») ·
`bare` («الله», the engine's own reading) · `asis`.

The free Edge service refuses SSML `<phoneme>` (tested: the stream is cut
off), so the heavy lam (tafkheem) of the Name cannot be forced; only the
spelling that makes Salma say it best can be chosen.

## What text cannot do

Full tajweed (madd lengths, ghunna, qalqala, ikhfa', the heavy and light lam of
the Name) is decided inside the voice engine. Text preparation can only give
it the right letters and vowels. Real tajweed needs a voice trained on
recitation, which is a separate decision (cost and licence).

## Mushaf text

`uthmaniToReading()` turns Uthmani (Mushaf) script into the standard script
the voice was trained on, for the voice only: alif wasla → alif, round sukun →
sukun, sila and iqlab marks and waqf signs removed, dagger alif → a written
long alif (the word of Majesty keeps its own spelling). Letters and vowels do
not change. No Quran text is shipped with this project.

A quoted ayah in Mushaf script inside a reply is detected and converted
automatically before Salma reads it.

## Reply voice settings

`config.json`:

```json
{ "voice": { "provider": "edge", "rate": "-8%", "pitch": "-2Hz", "filter": "broadcast" } }
```

- `provider`: `edge` (free Salma, default) or `elevenlabs`
  (`ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` in the environment; paid).
- `voice`: another Edge voice name, e.g. `ar-SA-ZariyahNeural`.
- `rate` (`-20%`…`+20%`), `pitch` (`-5Hz`…`+5Hz`), `filter` (`broadcast` warm
  radio sound, `clean` level only). Values in any other shape are ignored.
