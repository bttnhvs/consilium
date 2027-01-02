/** Control characters a text may have; any other one is a broken letter. */
const BROKEN = /(?![\t\n\f\r])\p{Cc}/gu;
/** A letter of another script; Greek is fine, units and names use it. */
const FOREIGN =
  '(?![\\p{scx=Latin}\\p{scx=Greek}\\p{scx=Common}])\\p{L}[\\p{M}]*';
const LATIN = '(?:(?=\\p{Ll})\\p{scx=Latin})';
/**
 * Such letters inside a word of ours ("lépésszámadのだがid") are a slip of the
 * model. On their own they may be a quote from a document, and stay.
 */
const MIXED = new RegExp(
  `(?<=${LATIN})(?:${FOREIGN})+|(?:${FOREIGN})+(?=${LATIN})`,
  'gu',
);
const MARK = '\u{fffd}';

/**
 * Small models sometimes write an invisible control character for a letter
 * such as µ, so "9 µg/l" looks like "9 g/l" on the screen. Shown as "�" the
 * gap is visible, to the reader and to the checks.
 */
export function markBroken(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.replace(BROKEN, MARK).replace(MIXED, MARK);
  }
  if (Array.isArray(value)) {
    return value.map(markBroken);
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, markBroken(item)]),
    );
  }
  return value;
}

export function hasBroken(value: unknown): boolean {
  return JSON.stringify(value)?.includes(MARK) ?? false;
}

export const BROKEN_PROBLEM =
  'Some characters of your answer are broken: a letter such as µ in a unit, or letters of another script inside a word. Return the whole answer again with every letter and unit written out correctly.';
