/** A number followed by a unit, e.g. "11 µg/l", "128/82 Hgmm", "5,4 %". */
const MEASURED =
  /(?<![\p{L}\p{N}.,])(\d+(?:[.,]\d+)?)(?:\s*[-–/]\s*(\d+(?:[.,]\d+)?))?\s*(?:%|‰|°C|(?:mmHg|Hgmm|mm|cm|kg|mg|g|dkg|µg|μg|ug|mcg|ng|pg|ml|dl|l|U|IU|NE|mmol|µmol|μmol|umol|nmol|pmol|giga|tera|fl|bpm)(?![\p{L}\p{N}])|\p{L}{1,5}\/(?:\p{L}|min|perc|nap)|\/perc|\/min)/giu;

const toNumber = (text: string) => Number(text.replace(',', '.'));

/** Values a statement claims to have been measured. */
export function measuredValues(text: string): number[] {
  return [...text.matchAll(MEASURED)].flatMap((match) =>
    [match[1], match[2]].flatMap((value) => (value ? [toNumber(value)] : [])),
  );
}

/** True when every measured value of the text is printed in the quotes. */
export function valuesAreQuoted(text: string, quotes: string[]): boolean {
  const printed = new Set(
    quotes.flatMap((quote) =>
      [...quote.matchAll(/\d+(?:[.,]\d+)?/g)].map(([value]) => toNumber(value)),
    ),
  );
  return measuredValues(text).every((value) => printed.has(value));
}

const WITH_UNIT =
  /(\d+(?:[.,]\d+)?)\s*((?:[µa-z]+\/[a-z\d]+)|%|°c|mmhg|hgmm|[kmµnp]?g|[mµ]?l|[mµnp]?mol|[mµ]?iu|ne)(?![\p{L}\d])/giu;

/** "9 µg/l" as "9µg/l": case matters (M is not m), the kind of µ does not. */
function amounts(text: string): string[] {
  // Two characters look like µ: the Greek letter and the micro sign.
  return [...text.replaceAll('\u03bc', '\u00b5').matchAll(WITH_UNIT)].map(
    ([, value = '', unit = '']) => value.replace(',', '.') + unit,
  );
}

/** Does every number in the text keep the unit it has in the original? */
export function unitsAreKept(text: string, original: string): boolean {
  const known = new Set(amounts(original));
  return amounts(text).every((amount) => known.has(amount));
}
