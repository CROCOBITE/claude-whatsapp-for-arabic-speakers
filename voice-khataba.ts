// Khataba voice: turns fully diacritized Classical Arabic into an orator-style
// voice-over with the "Salma" neural voice (free Edge Read Aloud service) or
// ElevenLabs, then gives it a stereo "radio" sound with ffmpeg.
//
// Why per-phrase synthesis: the free Edge service accepts only <speak>,
// <voice> and <prosody>, so pauses (waqf) cannot be written as <break>. We
// synthesize each phrase on its own and join them with real silence, which
// also lets us apply waqf (stopping on sukun) to the last word of each phrase,
// as a Quran reciter or a khateeb stops.
//
// The pure parts (planSpeech, applyWaqf, buildSsml, radioFilter) have no I/O
// and are unit-tested in tests/voice-khataba.test.ts. render() needs ffmpeg,
// and network access to the chosen TTS provider.

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// ---------------------------------------------------------------------------
// Arabic marks
// ---------------------------------------------------------------------------
const FATHA = '\u064E'
const DAMMA = '\u064F'
const KASRA = '\u0650'
const FATHATAN = '\u064B'
const DAMMATAN = '\u064C'
const KASRATAN = '\u064D'
const SHADDA = '\u0651'
const SUKUN = '\u0652'
const SUPERSCRIPT_ALIF = '\u0670'
const SHORT_VOWELS = new Set([FATHA, DAMMA, KASRA, FATHATAN, DAMMATAN, KASRATAN])
const ALL_MARKS = /[\u064B-\u0652\u0670]/

/** Pause after each kind of punctuation, in milliseconds. */
export const PAUSES: Record<string, number> = {
  '،': 280, ',': 280, '؛': 420, ';': 420, ':': 420,
  '.': 650, '؟': 650, '?': 650, '!': 650, '\n': 800,
}

export interface Segment {
  /** Phrase text as it will be spoken (waqf applied, punctuation removed). */
  text: string
  /** Silence after the phrase, in milliseconds. */
  pauseMs: number
}

/**
 * Waqf (stopping) on the last word of a phrase, by the rules a reciter uses:
 *  - tanween al-fath becomes a plain alif sound:  كِتَابًا → كِتَابَا
 *  - ta marbuta is read as a ha with sukun:       الرَّحْمَةُ → الرَّحْمَهْ
 *  - any other final short vowel or tanween becomes sukun:  الكِتَابُ → الكِتَابْ
 *  - a final shadda is kept, its vowel becomes sukun:  الحَقُّ → الحَقّْ
 *  - a word that already ends on sukun or a long vowel is left as it is.
 */
export function applyWaqf(word: string): string {
  if (!word) return word
  let w = word

  // Tanween al-fath, in either spelling: "ًا" or "اً", or on hamza / ta marbuta.
  if (w.endsWith(FATHATAN + 'ا')) return w.slice(0, -2) + FATHA + 'ا'
  if (w.endsWith('ا' + FATHATAN)) return w.slice(0, -2) + FATHA + 'ا'

  // Collect the trailing marks of the final letter.
  let i = w.length
  while (i > 0 && ALL_MARKS.test(w[i - 1])) i--
  const base = w.slice(0, i)
  const marks = w.slice(i)
  const last = base[base.length - 1]

  // Ta marbuta: stop on ha.
  if (last === 'ة') return base.slice(0, -1) + 'ه' + SUKUN

  // Tanween al-fath on a letter that takes no alif (e.g. hamza): read as fatha + alif.
  if (marks.includes(FATHATAN)) return base + marks.replace(FATHATAN, FATHA) + 'ا'

  if (![...marks].some((m) => SHORT_VOWELS.has(m))) return w // sukun, long vowel or bare
  const keep = [...marks].filter((m) => m === SHADDA || m === SUPERSCRIPT_ALIF).join('')
  return base + keep + SUKUN
}

// ---------------------------------------------------------------------------
// Lafz al-jalala (the word of Majesty)
// ---------------------------------------------------------------------------

/**
 * How "الله" is written for the voice. Partial tashkeel («اللهِ», with no
 * shadda) makes the engine guess and it can misread the Name, so every form is
 * rewritten one consistent way:
 *  - 'mushaf': the Mushaf spelling, lam with shadda + fatha + dagger alif
 *    («اللَّٰهِ»), prefixes and the case vowel kept («وَاللَّٰهِ», «لِلَّٰهِ»,
 *    «بِاللَّٰهِ», «اللَّٰهُمَّ»);
 *  - 'plain': the usual modern spelling, shadda + fatha, no dagger alif
 *    («اللَّهِ»);
 *  - 'shadda': shadda only, no vowels on the Name («اللّه»);
 *  - 'bare': no marks on the word at all, so the engine says it the way it
 *    learned it;
 *  - 'asis': unchanged.
 * Which one sounds right on Salma is decided by ear (see docs/voice-salma.md).
 */
export type JalalaStyle = 'mushaf' | 'plain' | 'shadda' | 'bare' | 'asis'

const MARKS_RE = /[\u064B-\u0652\u0670\u0640]/g
const JALALA_RE = /^([وف]?)([بت]?)(الله|لله)(م?)$/

export function fixJalala(text: string, style: JalalaStyle = 'mushaf'): string {
  if (style === 'asis') return text
  return text.replace(/[\u0621-\u064A\u064B-\u0652\u0670\u0640]+/g, (word) => {
    const bare = word.replace(MARKS_RE, '')
    const m = JALALA_RE.exec(bare)
    if (!m) return word
    const [, conj, prep, core, mim] = m
    if (style === 'bare') return bare
    // The case vowel the writer put on the ha, if any.
    const tail = word.slice(word.lastIndexOf('ه') + 1)
    let vowel = [FATHA, DAMMA, KASRA].find((v) => tail.includes(v)) ?? ''
    if (prep || core === 'لله') vowel = KASRA // after بِ / تَ / لِ the Name is genitive
    let out = conj ? conj + FATHA : ''
    if (prep) out += prep + (prep === 'ب' ? KASRA : FATHA)
    out += core === 'لله' ? 'ل' + KASRA : 'ال'
    if (style === 'shadda') out += 'ل' + SHADDA + 'ه' + (mim ? 'م' + SHADDA : '')
    else {
      out += 'ل' + SHADDA + FATHA + (style === 'mushaf' ? SUPERSCRIPT_ALIF : '') + 'ه'
      out += mim ? DAMMA + 'م' + SHADDA + FATHA : vowel
    }
    return out.normalize('NFC') // canonical mark order, as typed text usually is
  })
}

// ---------------------------------------------------------------------------
// Uthmani (Mushaf) script → the standard script the voice was trained on
// ---------------------------------------------------------------------------

/**
 * Mushaf text uses marks a modern-text voice does not know: alif wasla (ٱ),
 * the round sukun (ۡ), the small waw / ya of sila (ۥ ۦ), the small meem of
 * iqlab (ۢ ۭ), the dagger alif for a long "aa" (مَٰلِكِ). For the voice only,
 * rewrite them in standard script: the letters and vowels stay the same, the
 * long vowels become real letters so they are held. The displayed text is
 * never changed by this.
 */
const UTHMANI_MARKS = /[\u0671\u06D6-\u06ED]/

export function uthmaniToReading(text: string): string {
  return text
    .replace(/\u0671/g, 'ا')                  // alif wasla
    .replace(/\u06E1/g, SUKUN)                // round sukun → sukun
    .replace(/[\u06E5\u06E6]/g, '')           // small waw / ya (sila)
    .replace(/[\u06E2\u06ED]/g, '')           // small meem (iqlab)
    .replace(/[\u06D6-\u06DC\u06DE-\u06E0\u06E3\u06E4\u06E7-\u06ED]/g, '') // waqf signs and other small marks
    .replace(/\u0640(?=\u0670)/g, '')         // tatweel before a dagger alif
    // Dagger alif after a fatha is a long "aa": write the alif. The word of
    // Majesty keeps its own spelling (fixJalala).
    .replace(/([\u064B-\u0652]*)\u0670/g, (_, marks: string) => marks.replace(/\u064E/g, '') + FATHA + 'ا')
    .replace(/\u0640/g, '')
    .normalize('NFC')
}

/** Split a script into spoken phrases, apply waqf to each, and set the pauses. */
export function planSpeech(script: string, opts: { jalala?: JalalaStyle } = {}): Segment[] {
  const out: Segment[] = []
  let clean = script.replace(/\r/g, '').replace(/[«»"“”()\[\]﴾﴿]/g, '')
  // A quoted ayah in Mushaf script is read in standard script (the owner's
  // text is never changed, only what Salma is given).
  if (UTHMANI_MARKS.test(clean)) clean = uthmaniToReading(clean)
  const text = fixJalala(clean, opts.jalala ?? DEFAULT_VOICE.jalala)
  let buf = ''
  const flush = (punct: string) => {
    const phrase = buf.replace(/\s+/g, ' ').trim()
    buf = ''
    if (!phrase) {
      // Punctuation with no words before it only lengthens the previous pause.
      if (out.length) out[out.length - 1].pauseMs = Math.max(out[out.length - 1].pauseMs, PAUSES[punct] ?? 0)
      return
    }
    const words = phrase.split(' ')
    words[words.length - 1] = applyWaqf(words[words.length - 1])
    out.push({ text: words.join(' '), pauseMs: PAUSES[punct] ?? 0 })
  }
  for (const ch of text) {
    if (ch in PAUSES) flush(ch)
    else buf += ch
  }
  flush('.')
  if (out.length) out[out.length - 1].pauseMs = 0
  return out
}

export function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

export interface VoiceOptions {
  /** Edge voice name. Salma is the Egyptian Arabic female voice. */
  voice?: string
  /** Prosody rate, e.g. "-8%". A khateeb speaks a little slower than chat. */
  rate?: string
  /** Prosody pitch, e.g. "-2Hz". */
  pitch?: string
  /** How the word of Majesty is written for the voice (fixJalala). */
  jalala?: JalalaStyle
}

export const DEFAULT_VOICE: Required<VoiceOptions> = {
  voice: 'ar-EG-SalmaNeural',
  rate: '-8%',
  pitch: '-2Hz',
  jalala: 'mushaf',
}

/** The SSML the Edge service accepts: speak, voice and prosody only. */
export function buildSsml(text: string, opts: VoiceOptions = {}): string {
  const o = { ...DEFAULT_VOICE, ...opts }
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ar-EG">` +
    `<voice name="${escapeXml(o.voice)}"><prosody rate="${escapeXml(o.rate)}" pitch="${escapeXml(o.pitch)}">` +
    `${escapeXml(text)}</prosody></voice></speak>`
}

/**
 * ffmpeg filter chains. "broadcast" is a warm radio sound in true stereo;
 * "clean" only levels the voice. Starting values: tune them by ear on real
 * Salma output. Keep the echo light: heavy reverb hurts Arabic clarity.
 */
export function radioFilter(kind: 'broadcast' | 'clean' = 'broadcast'): string {
  if (kind === 'clean') return 'highpass=f=80,acompressor=threshold=-20dB:ratio=2.5:makeup=2,loudnorm=I=-16:TP=-1.5:LRA=9'
  return [
    'highpass=f=90',
    'lowpass=f=9500',
    'equalizer=f=180:t=q:w=1:g=3',
    'equalizer=f=3200:t=q:w=1.2:g=2',
    'acompressor=threshold=-20dB:ratio=3:attack=5:release=80:makeup=3',
    'pan=stereo|c0=c0|c1=c0',
    'haas=side_gain=0.9:middle_source=mid',
    'aecho=0.8:0.55:35|55:0.18|0.12',
    'stereotools=slev=1.15',
    'loudnorm=I=-16:TP=-1.5:LRA=9',
    'alimiter=limit=0.89',
  ].join(',')
}

// ---------------------------------------------------------------------------
// Providers
// ---------------------------------------------------------------------------
/** Turns one phrase into an audio file (any format ffmpeg reads). */
export type Synth = (text: string, outFile: string, opts: VoiceOptions) => Promise<void>

/** Free Edge Read Aloud service, through the msedge-tts package (MIT). */
export const edgeSynth: Synth = async (text, outFile, opts) => {
  const mod: any = await import('msedge-tts').catch(() => {
    throw new Error('msedge-tts is not installed: run `npm install msedge-tts`')
  })
  const o = { ...DEFAULT_VOICE, ...opts }
  // The WebSocket ignores HTTPS_PROXY by itself; behind a proxy, hand it an agent.
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy
  let agent: unknown
  if (proxy) {
    const pa: any = await import('https-proxy-agent').catch(() => null)
    if (!pa) throw new Error('HTTPS_PROXY is set: run `npm install https-proxy-agent` so the voice can pass the proxy')
    agent = new pa.HttpsProxyAgent(proxy)
  }
  const tts = new mod.MsEdgeTTS(agent ? { agent } : undefined)
  await tts.setMetadata(o.voice, mod.OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3 ?? 'audio-24khz-96kbitrate-mono-mp3')
  // msedge-tts wraps the input in its own SSML without escaping it.
  const { audioStream } = await tts.toStream(escapeXml(text), { rate: o.rate, pitch: o.pitch })
  const chunks: Buffer[] = []
  await new Promise<void>((resolve, reject) => {
    audioStream.on('data', (d: Buffer) => chunks.push(d))
    audioStream.on('close', () => resolve())
    audioStream.on('error', reject)
  })
  if (!chunks.length) throw new Error('the Edge service returned no audio')
  fs.writeFileSync(outFile, Buffer.concat(chunks))
  tts.close?.()
}

/** ElevenLabs (needs ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID). */
export const elevenLabsSynth: Synth = async (text, outFile) => {
  const key = process.env.ELEVENLABS_API_KEY
  const voiceId = process.env.ELEVENLABS_VOICE_ID
  if (!key || !voiceId) throw new Error('set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID')
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({
      text,
      model_id: process.env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2',
      language_code: 'ar',
      voice_settings: { stability: 0.6, similarity_boost: 0.8, style: 0.3 },
    }),
  })
  if (!res.ok) throw new Error(`ElevenLabs answered ${res.status}: ${(await res.text()).slice(0, 200)}`)
  fs.writeFileSync(outFile, Buffer.from(await res.arrayBuffer()))
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
export interface RenderOptions extends VoiceOptions {
  outDir: string
  synth?: Synth
  filter?: 'broadcast' | 'clean'
  /** Base name of the output files. */
  name?: string
}

export interface RenderResult {
  segments: Segment[]
  /** Stereo MP3 for the TV and speakers. */
  stereoMp3: string
  /** Mono 48 kHz OGG Opus for WhatsApp voice notes. */
  voiceNoteOgg: string
}

function ffmpeg(args: string[]): void {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8' })
  if (r.error) throw new Error(`ffmpeg could not start (${r.error.message}); install ffmpeg`)
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${(r.stderr || '').slice(-400)}`)
}

/** Synthesize a script phrase by phrase, join with waqf pauses, and master it. */
export async function render(script: string, opts: RenderOptions): Promise<RenderResult> {
  const segments = planSpeech(script, { jalala: opts.jalala })
  if (!segments.length) throw new Error('the script has no words')
  const synth = opts.synth ?? edgeSynth
  const name = opts.name ?? 'khataba'
  fs.mkdirSync(opts.outDir, { recursive: true })
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'khataba-'))
  try {
    const inputs: string[] = []
    const parts: string[] = []
    for (let i = 0; i < segments.length; i++) {
      const raw = path.join(work, `p${i}.audio`)
      await synth(segments[i].text, raw, opts)
      // Normalize every phrase to the same format so they join cleanly.
      const wav = path.join(work, `p${i}.wav`)
      ffmpeg(['-i', raw, '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', wav])
      inputs.push('-i', wav)
      parts.push(`[${parts.length}:a]`)
      if (segments[i].pauseMs > 0) {
        const sil = path.join(work, `s${i}.wav`)
        ffmpeg(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', (segments[i].pauseMs / 1000).toFixed(3), '-c:a', 'pcm_s16le', sil])
        inputs.push('-i', sil)
        parts.push(`[${parts.length}:a]`)
      }
    }
    const joined = path.join(work, 'joined.wav')
    ffmpeg([...inputs, '-filter_complex', `${parts.join('')}concat=n=${parts.length}:v=0:a=1[out]`, '-map', '[out]', '-c:a', 'pcm_s16le', joined])

    const stereoMp3 = path.join(opts.outDir, `${name}.mp3`)
    ffmpeg(['-i', joined, '-af', radioFilter(opts.filter), '-ar', '48000', '-ac', '2', '-c:a', 'libmp3lame', '-q:a', '2', stereoMp3])
    const voiceNoteOgg = path.join(opts.outDir, `${name}.ogg`)
    ffmpeg(['-i', stereoMp3, '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', '32k', '-f', 'ogg', voiceNoteOgg])
    return { segments, stereoMp3, voiceNoteOgg }
  } finally {
    fs.rmSync(work, { recursive: true, force: true })
  }
}

// ---------------------------------------------------------------------------
// Reply voice settings (config.json "voice")
// ---------------------------------------------------------------------------

export interface ReplyVoiceConfig {
  provider?: 'edge' | 'elevenlabs'
  /** Edge voice name; default Salma. */
  voice?: string
  rate?: string
  pitch?: string
  filter?: 'broadcast' | 'clean'
}

const RATE_RE = /^[+-]?\d{1,2}%$/
const PITCH_RE = /^[+-]?\d{1,2}Hz$/
const VOICE_RE = /^[a-z]{2}-[A-Z]{2}-[A-Za-z]+Neural$/

/** Render options for a reply from config, with anything odd dropped (defaults win). */
export function replyVoiceOptions(cfg: ReplyVoiceConfig | undefined, jalala?: JalalaStyle): Omit<RenderOptions, 'outDir'> {
  const c = cfg ?? {}
  const o: Omit<RenderOptions, 'outDir'> = { synth: c.provider === 'elevenlabs' ? elevenLabsSynth : edgeSynth }
  if (c.voice && VOICE_RE.test(c.voice)) o.voice = c.voice
  if (c.rate && RATE_RE.test(c.rate)) o.rate = c.rate
  if (c.pitch && PITCH_RE.test(c.pitch)) o.pitch = c.pitch
  if (c.filter === 'clean' || c.filter === 'broadcast') o.filter = c.filter
  if (jalala) o.jalala = jalala
  return o
}

// ---------------------------------------------------------------------------
// Command line:  node voice-khataba.ts <script.txt | "text"> [outDir] [--provider edge|elevenlabs] [--plan]
// ---------------------------------------------------------------------------
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2)
  const flag = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : undefined }
  const provider = flag('--provider') ?? 'edge'
  const planOnly = args.includes('--plan') && (args.splice(args.indexOf('--plan'), 1), true)
  const [src, outDir = './voice-out'] = args
  if (!src) {
    console.error('usage: node voice-khataba.ts <script.txt | "text"> [outDir] [--provider edge|elevenlabs] [--plan]')
    process.exit(2)
  }
  const script = fs.existsSync(src) ? fs.readFileSync(src, 'utf8') : src
  if (planOnly) {
    for (const s of planSpeech(script)) console.log(`${s.text}  ⟨${s.pauseMs}ms⟩`)
  } else {
    const synth = provider === 'elevenlabs' ? elevenLabsSynth : edgeSynth
    render(script, { outDir, synth }).then(
      (r) => console.log(`${r.segments.length} phrases\nTV (stereo): ${r.stereoMp3}\nWhatsApp voice note: ${r.voiceNoteOgg}`),
      (e) => { console.error(String(e?.message ?? e)); process.exit(1) },
    )
  }
}
