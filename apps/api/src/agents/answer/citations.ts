import type { MeasurementSeries } from '../../modules/measurements/measurements.service';

export interface DocumentCitation {
  ref: number;
  documentId: string;
  pageNo: number;
  /** As the page has it. */
  quote: string;
  series?: undefined;
}

export interface SeriesCitation {
  ref: number;
  series: MeasurementSeries;
  /** The lines used of what the tool returned; for checks, never stored. */
  quote: string;
  documentId?: undefined;
}

export type VerifiedCitation = DocumentCitation | SeriesCitation;

/** A source before it has its number. */
export type FoundSource =
  Omit<DocumentCitation, 'ref'> | Omit<SeriesCitation, 'ref'>;

const same = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

function sameSource(a: FoundSource, b: FoundSource): boolean {
  if (a.series || b.series) {
    return (
      a.series?.kind === b.series?.kind &&
      a.series?.from.getTime() === b.series?.from.getTime() &&
      a.series?.to.getTime() === b.series?.to.getTime()
    );
  }
  return (
    a.documentId === b.documentId &&
    a.pageNo === b.pageNo &&
    same(a.quote, b.quote)
  );
}

/** Adds a source to the list unless it is there; returns its number. */
export function refOf(list: VerifiedCitation[], found: FoundSource): number {
  const known = list.find((citation) => sameSource(citation, found));
  if (!known) {
    const ref = list.length + 1;
    list.push({ ...found, ref });
    return ref;
  }
  // One source for the whole series, whichever lines were used.
  if (known.series && !known.quote.includes(found.quote)) {
    known.quote += `\n${found.quote}`;
  }
  return known.ref;
}
