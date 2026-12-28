/** Lower case without accents, the same folding as f_unaccent + simple. */
export function fold(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

/** One word of the query as Postgres parsed it. */
export interface ParsedWord {
  /** Hungarian stems; empty for stop words ("mikor", "volt"). */
  stems: string[];
  /** Unaccented whole words; a compound also lists its parts. */
  words: string[];
}

export interface SearchTerm {
  /** tsquery text, passed as a bound parameter. */
  tsquery: string;
  /** A passage word starting with one of these gets marked. */
  prefixes: string[];
}

const MIN_PART = 4;
const MIN_STEM = 3;

const quote = (lexeme: string) =>
  `'${lexeme.replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;

/**
 * One term per query word, matching any of: words that start with it as
 * typed, and its stem as a whole word. The stemmer alone is not enough
 * ("ferritin" and "ferritint" stem differently), a prefix of the stem is too
 * much ("lelet" stems to "lel").
 */
export function toTerms(parsed: ParsedWord[]): SearchTerm[] {
  return parsed.flatMap(({ stems, words }) => {
    if (stems.length === 0 || words.length === 0) {
      return [];
    }
    // "d-vitamin" is parsed as d-vitamin, d, vitamin: "d" would match a lot.
    const longest = Math.max(...words.map((word) => word.length));
    const prefixes = words.filter(
      (word) => word.length === longest || word.length >= MIN_PART,
    );
    const exact = new Set(
      stems
        .filter((stem) => stem.length >= MIN_STEM)
        .flatMap((stem) => [stem, fold(stem)]),
    );
    const tsquery = [
      ...prefixes.map((word) => `${quote(word)}:*`),
      ...[...exact].map(quote),
    ].join(' | ');
    const stemPrefixes = [...exact]
      .map(fold)
      .filter((s) => s.length >= MIN_PART);
    return [
      { tsquery, prefixes: [...new Set([...prefixes, ...stemPrefixes])] },
    ];
  });
}
