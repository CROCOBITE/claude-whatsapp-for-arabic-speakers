// Arabic text normalization for search. Pure, no I/O.
//
// Messages are stored as written (with or without tashkeel, any hamza form),
// but people search the way they type: «كتب» must find «كَتَبَ», «طالب» must
// find «الطالب», «مدرسة» must find «مدرسه». Both the indexed text and the
// query go through the same normalization, so they meet in the middle.

const HARAKAT = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g // tashkeel and Quranic marks
const TATWEEL = /\u0640/g
const ARABIC_WORD = /[\u0621-\u064A\u0660-\u0669\u0671-\u06D3]+/g

/** The definite article and the prefixes that commonly carry it. */
const ARTICLE_PREFIXES = ['وال', 'فال', 'بال', 'كال', 'لل', 'ال']

function normalizeLetters(s: string): string {
  return s
    .replace(HARAKAT, '')
    .replace(TATWEEL, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
}

/** Drop the definite article (and a conjunction or preposition fused to it),
 *  as long as at least two letters of the word remain. */
export function stripArticle(word: string): string {
  for (const p of ARTICLE_PREFIXES) {
    if (word.startsWith(p) && word.length - p.length >= 2) return word.slice(p.length)
  }
  return word
}

/** Normalize Arabic text for indexing or for a search query. Non-Arabic text
 *  (Latin words, digits, FTS operators and quotes) passes through unchanged. */
export function normalizeArabic(text: string): string {
  if (!text) return ''
  return normalizeLetters(text).replace(ARABIC_WORD, (w) => stripArticle(w))
}

/** True when the text contains Arabic letters. */
export function hasArabic(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text || '')
}
