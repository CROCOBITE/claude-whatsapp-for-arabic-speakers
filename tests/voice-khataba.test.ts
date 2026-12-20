// Unit tests for the khataba voice planner (waqf, phrase pauses, SSML, ffmpeg).
// Imports the PURE module only — never server.ts / bootstrap.mjs.

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { applyWaqf, planSpeech, buildSsml, radioFilter, render, type Synth } from '../voice-khataba.ts'
import { fixJalala, uthmaniToReading, replyVoiceOptions, edgeSynth, elevenLabsSynth } from '../voice-khataba.ts'

test('waqf: final damma, kasra and fatha become sukun', () => {
  assert.equal(applyWaqf('الكِتَابُ'), 'الكِتَابْ')
  assert.equal(applyWaqf('العِلْمِ'), 'العِلْمْ')
  assert.equal(applyWaqf('كَتَبَ'), 'كَتَبْ')
})

test('waqf: tanween al-damm and al-kasr become sukun', () => {
  assert.equal(applyWaqf('كِتَابٌ'), 'كِتَابْ')
  assert.equal(applyWaqf('كِتَابٍ'), 'كِتَابْ')
})

test('waqf: tanween al-fath is read as a long alif, in both spellings', () => {
  assert.equal(applyWaqf('كِتَابًا'), 'كِتَابَا')
  assert.equal(applyWaqf('كِتَاباً'), 'كِتَابَا')
  assert.equal(applyWaqf('سَمَاءً'), 'سَمَاءَا')
})

test('waqf: ta marbuta is read as ha with sukun', () => {
  assert.equal(applyWaqf('الرَّحْمَةُ'), 'الرَّحْمَهْ')
  assert.equal(applyWaqf('رَحْمَةً'), 'رَحْمَهْ')
})

test('waqf: shadda is kept, words already stopped are untouched', () => {
  assert.equal(applyWaqf('الحَقُّ'), 'الحَقّْ')
  assert.equal(applyWaqf('مَنْ'), 'مَنْ')
  assert.equal(applyWaqf('فِي'), 'فِي')
  assert.equal(applyWaqf('عَلَى'), 'عَلَى')
})

test('plan: splits on Arabic punctuation, stops each phrase, sets pauses', () => {
  const plan = planSpeech('العِلْمُ نُورٌ، وَالجَهْلُ ظَلَامٌ. فَاطْلُبِ العِلْمَ؟')
  assert.deepEqual(plan.map((s) => s.text), ['العِلْمُ نُورْ', 'وَالجَهْلُ ظَلَامْ', 'فَاطْلُبِ العِلْمْ'])
  assert.deepEqual(plan.map((s) => s.pauseMs), [280, 650, 0])
})

test('plan: quotes and brackets are not spoken, empty phrases are dropped', () => {
  const plan = planSpeech('«مَرْحَبًا»، ، (يَا وَلِيدُ).')
  assert.deepEqual(plan.map((s) => s.text), ['مَرْحَبَا', 'يَا وَلِيدْ'])
})

test('ssml: only speak, voice and prosody, with the text escaped', () => {
  const ssml = buildSsml('أ < ب & ج')
  assert.match(ssml, /^<speak [^>]*><voice name="ar-EG-SalmaNeural"><prosody rate="-8%" pitch="-2Hz">/)
  assert.ok(ssml.includes('أ &lt; ب &amp; ج'))
  assert.ok(!/<break|<phoneme|<emphasis/.test(ssml))
})

const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0

test('render: joins phrases with pauses and masters stereo mp3 + mono voice note', { skip: !hasFfmpeg && 'ffmpeg not installed' }, async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'khataba-test-'))
  // A stand-in voice: one 0.5 s tone per phrase, so the test needs no network.
  const tone: Synth = async (_text, file) => {
    const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=220:duration=0.5', '-c:a', 'libmp3lame', '-f', 'mp3', file])
    assert.equal(r.status, 0)
  }
  try {
    const r = await render('السَّلَامُ عَلَيْكُمْ، وَرَحْمَةُ اللهِ.', { outDir: out, synth: tone, name: 't' })
    assert.equal(r.segments.length, 2)
    const probe = (f: string) => spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=channels:format=duration', '-of', 'json', f], { encoding: 'utf8' })
    const mp3 = JSON.parse(probe(r.stereoMp3).stdout)
    assert.equal(mp3.streams[0].channels, 2)
    // two 0.5 s phrases + one 0.28 s pause, give or take the encoder's padding
    const dur = Number(mp3.format.duration)
    assert.ok(dur > 1.1 && dur < 1.5, `duration ${dur}`)
    const ogg = JSON.parse(probe(r.voiceNoteOgg).stdout)
    assert.equal(ogg.streams[0].channels, 1)
  } finally {
    fs.rmSync(out, { recursive: true, force: true })
  }
})

test('radio filter: broadcast chain is stereo, clean chain is not', () => {
  assert.ok(radioFilter('broadcast').includes('pan=stereo'))
  assert.ok(!radioFilter('clean').includes('pan=stereo'))
})

test('the word of Majesty: one consistent spelling for the voice', () => {
  const N = (x: string) => x.normalize('NFC')
  assert.equal(fixJalala('وَرَحْمَةُ اللهِ'), N('وَرَحْمَةُ اللَّٰهِ'))
  assert.equal(fixJalala('إِنْ شَاءَ اللهُ'), N('إِنْ شَاءَ اللَّٰهُ'))
  assert.equal(fixJalala('الحَمْدُ لله'), N('الحَمْدُ لِلَّٰهِ'))
  assert.equal(fixJalala('بالله'), N('بِاللَّٰهِ'))
  assert.equal(fixJalala('وَاللهِ'), N('وَاللَّٰهِ'))
  assert.equal(fixJalala('اللهم'), N('اللَّٰهُمَّ'))
  assert.equal(fixJalala('رَحْمَةُ اللهِ', 'bare'), N('رَحْمَةُ الله'))
  assert.equal(fixJalala('اللهِ', 'asis'), N('اللهِ'))
  assert.equal(fixJalala('رَحْمَةُ اللهِ', 'plain'), N('رَحْمَةُ اللَّهِ'))
  assert.equal(fixJalala('قُلْ هُوَ اللهُ', 'shadda'), N('قُلْ هُوَ اللّه'))
  for (const w of ['اللهو', 'الإله', 'إله', 'آلة']) assert.equal(fixJalala(w), w, `${w} is not the Name`)
  const plan = planSpeech('وَرَحْمَةُ اللهِ.')
  assert.equal(plan[0].text.normalize('NFC'), N('وَرَحْمَةُ اللَّٰهْ'), 'waqf keeps the shadda and dagger alif')
})

test('Uthmani marks become standard script for the voice', () => {
  const N = (x: string) => x.normalize('NFC')
  // Built from code points so the test does not depend on how an editor stores the marks.
  const wasla = '\u0671', roundSukun = '\u06E1', dagger = '\u0670', smallWaw = '\u06E5', smallMeem = '\u06E2'
  assert.equal(N(uthmaniToReading(`مَ${dagger}لِكِ`)), N('مَالِكِ'))
  assert.equal(N(uthmaniToReading(`${wasla}لۡحَمۡدُ`.replace(/\u06E1/g, roundSukun))), N('الْحَمْدُ'))
  assert.equal(N(uthmaniToReading(`لَّهُ${smallWaw}`)), N('لَّهُ'))
  assert.equal(N(uthmaniToReading(`أَحَدُ${smallMeem}`)), N('أَحَدُ'))
  assert.equal(N(uthmaniToReading(`ٱلنَّفَّـ${dagger}ثَ${dagger}تِ`)), N('النَّفَّاثَاتِ'))
  assert.ok(!/[\u0671\u06E1-\u06ED\u0640]/.test(uthmaniToReading(`${wasla}لرَّحۡمَ${dagger}نِ`)), 'no Uthmani-only marks left')
})

test('a quoted Mushaf ayah is read in standard script automatically', () => {
  const ayah = 'قُلۡ هُوَ \u0671للَّهُ أَحَدٌ'
  const plan = planSpeech(ayah + '.')
  assert.ok(!/[\u0671\u06E1]/.test(plan[0].text))
  assert.ok(plan[0].text.normalize('NFC').endsWith('أَحَدْ'.normalize('NFC')))
  assert.equal(planSpeech('كِتَابٌ.')[0].text, 'كِتَابْ', 'ordinary text untouched')
})

test('reply voice settings: defaults win over odd values', () => {
  assert.equal(replyVoiceOptions(undefined).synth, edgeSynth)
  assert.equal(replyVoiceOptions({ provider: 'elevenlabs' }).synth, elevenLabsSynth)
  const o = replyVoiceOptions({ rate: '-12%', pitch: '+1Hz', voice: 'ar-SA-ZariyahNeural', filter: 'clean' }, 'mushaf')
  assert.deepEqual([o.rate, o.pitch, o.voice, o.filter, o.jalala], ['-12%', '+1Hz', 'ar-SA-ZariyahNeural', 'clean', 'mushaf'])
  const bad = replyVoiceOptions({ rate: 'fast"/><x', pitch: '9000Hz', voice: '"><evil', filter: 'loud' as any })
  assert.deepEqual([bad.rate, bad.pitch, bad.voice, bad.filter], [undefined, undefined, undefined, undefined])
})
