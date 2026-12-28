import { plainText } from '../../modules/search/snippet';

/** Shorter pieces are on almost any page and prove nothing. */
const MIN_LENGTH = 6;

interface Folded {
  text: string;
  /** Index in the source of every character of `text`. */
  at: number[];
}

/**
 * Letters and digits decide: case, spaces, dashes, table cell separators and
 * Unicode variants of the same character do not. Accents do count.
 */
function foldForQuote(source: string): Folded {
  let text = '';
  const at: number[] = [];
  let gap = false;
  for (let i = 0; i < source.length; i += 1) {
    const char = (source[i] ?? '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[‐‑‒–—−]/g, '-')
      .replace(/[„”“»«]/g, '"')
      .replace(/[’‘]/g, "'")
      .replace(/\u03bc/g, 'µ');
    if (/^[\s|·*_`]*$/.test(char)) {
      gap = text !== '';
      continue;
    }
    if (gap) {
      text += ' ';
      at.push(i);
      gap = false;
    }
    for (const part of char) {
      text += part;
      at.push(i);
    }
  }
  return { text, at };
}

const isWord = (char: string | undefined) =>
  char !== undefined && /[\p{L}\p{N}]/u.test(char);

/**
 * Finds a quote on a page and returns it as the page has it, or null. It
 * must not start or end inside a word or number: "Ferritin 1" is not on a
 * page that says "Ferritin 11".
 */
export function findQuote(pageText: string, quote: string): string | null {
  const page = plainText(pageText.normalize('NFC'));
  const haystack = foldForQuote(page);
  const needle = foldForQuote(plainText(quote.normalize('NFC'))).text;
  if (needle.length < MIN_LENGTH) {
    return null;
  }
  let from = haystack.text.indexOf(needle);
  while (from >= 0) {
    const to = from + needle.length;
    const cutsStart =
      isWord(haystack.text[from]) && isWord(haystack.text[from - 1]);
    const cutsEnd =
      isWord(haystack.text[to - 1]) &&
      (isWord(haystack.text[to]) || cutsNumber(haystack.text, to));
    if (!cutsStart && !cutsEnd) {
      const start = haystack.at[from] ?? 0;
      const end = haystack.at[to - 1] ?? start;
      return page.slice(start, end + 1);
    }
    from = haystack.text.indexOf(needle, from + 1);
  }
  return null;
}

/** "3" at the start of "3,6". */
const cutsNumber = (text: string, to: number) =>
  /\d/.test(text[to - 1] ?? '') && /^[.,]\d/.test(text.slice(to, to + 2));
