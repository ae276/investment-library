// Hebrew-aware normalization shared by the search index (build) and the query (browser).
// Removes niqqud and punctuation, unifies final letters and doubled vav/yod used in
// transliteration (דייוויד / דיוויד), so "גרהם", "גראהם" and "Graham" style variants meet.
const FINALS: Record<string, string> = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
export function normalize(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-֑ͯ-ׇ]/g, '')
    .toLowerCase()
    .replace(/[ךםןףץ]/g, (c) => FINALS[c])
    .replace(/["'`׳״’‘“”]/g, '') // geresh/gershayim join the word: נדל"ן = נדלן, ג'פרי = גפרי
    .replace(/[\-–—־.,:;!?()[\]{}\/\\|&+]/g, ' ')
    .replace(/וו/g, 'ו')
    .replace(/יי/g, 'י')
    .replace(/\s+/g, ' ')
    .trim();
}
