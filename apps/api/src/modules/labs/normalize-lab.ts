import type { Extraction, LabAnalyteName, LabFlag } from '@consilium/shared';
import type { NewLabResultRow } from '../../db/schema';
import { type Analyte, ANALYTES, type Conversion } from './analytes';

type PrintedValue = Extraction['labValues'][number];
export type NormalizedLab = Omit<NewLabResultRow, 'userId' | 'documentId'>;

/** Words that name the usual sample and do not change the test. */
const SAMPLE_WORDS = new Set(['szerum', 'serum', 'plazma', 'plasma', 'ver']);
const SAMPLE_PREFIXES = new Set(['s', 'se', 'p']);
/** Another sample is another test, even with the same analyte name. */
const OTHER_SAMPLES =
  /(vizelet|urine|liquor|szeklet|stool|nyal|saliva|csf|punktatum)/;

const unaccent = (text: string) =>
  text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

/** "D3-vitamin (25-OH)" and "25-OH D3 vitamin" give the same words. */
export function nameKey(name: string): string {
  let words = unaccent(name)
    .split(/[^\p{L}\p{N}%]+/u)
    .filter((word) => word !== '');
  if (words.length > 1 && SAMPLE_PREFIXES.has(words[0] ?? '')) {
    words = words.slice(1);
  }
  const meaningful = words.filter((word) => !SAMPLE_WORDS.has(word));
  return (meaningful.length ? meaningful : words).sort().join(' ');
}

/** "10^9 / L", "×10⁹/l" and "109/l" are one unit, as are "µg" and "mcg". */
export function normalizeUnit(unit: string): string {
  return unit
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s^*×·]/g, '')
    .replace(/^x(?=10)/, '')
    .replace(/μ|mcg/g, (match) => (match === 'mcg' ? 'ug' : 'u'))
    .replace(/liter/g, 'l')
    .replace(/,/g, '.');
}

const byName = new Map<string, Analyte[]>();
for (const analyte of ANALYTES) {
  for (const key of new Set(analyte.names.map(nameKey))) {
    byName.set(key, [...(byName.get(key) ?? []), analyte]);
  }
}
const byKey = new Map(ANALYTES.map((analyte) => [analyte.key, analyte]));

function conversionFor(analyte: Analyte, unit: string): Conversion | undefined {
  return unit === (analyte.unit === null ? '' : normalizeUnit(analyte.unit))
    ? 1
    : analyte.units?.[unit];
}

function convert(value: number | null, by: Conversion): number | null {
  if (value === null || by === 1) {
    return value;
  }
  const { factor, offset } =
    typeof by === 'number' ? { factor: by, offset: 0 } : by;
  // Four significant digits: more would pretend precision.
  return Number((value * factor + offset).toPrecision(4));
}

function flagOf(
  printed: LabFlag | null,
  value: number | null,
  low: number | null,
  high: number | null,
): LabFlag | null {
  if (printed && printed !== 'normal') {
    return printed;
  }
  if (value === null || (low === null && high === null)) {
    return printed;
  }
  if (low !== null && value < low) return 'low';
  if (high !== null && value > high) return 'high';
  return 'normal';
}

/** One printed lab value, assigned to a trend and converted to its unit. */
export function normalizeLab(
  printed: PrintedValue,
  position: number,
): NormalizedLab {
  const unit = printed.unit ? normalizeUnit(printed.unit) : '';
  const words = nameKey(printed.name);
  const candidates = OTHER_SAMPLES.test(words) ? [] : (byName.get(words) ?? []);
  const analyte = candidates.find((c) => conversionFor(c, unit) !== undefined);
  const by = analyte ? (conversionFor(analyte, unit) ?? 1) : 1;
  const refLow = convert(printed.refLow, by);
  const refHigh = convert(printed.refHigh, by);
  return {
    position,
    // Unknown name, or a unit that cannot be converted: its own trend.
    analyteKey: analyte
      ? analyte.key
      : `${candidates[0]?.key ?? `raw:${words}`}@${unit}`,
    valueNum: convert(printed.valueNum, by),
    valueText: printed.valueText,
    unit: analyte ? analyte.unit : printed.unit,
    refLow,
    refHigh,
    // Judged on the printed numbers: rounding must not move a borderline one.
    flag: flagOf(
      printed.flag,
      printed.valueNum,
      printed.refLow,
      printed.refHigh,
    ),
    printedName: printed.name,
    printedValue: printed.valueNum,
    printedUnit: printed.unit,
    pageNo: printed.page,
    confidence: printed.confidence,
  };
}

/** Name of a trend; an analyte that is not in the dictionary has none. */
export function analyteName(key: string): LabAnalyteName | null {
  const analyte = byKey.get(key.split('@')[0] ?? key);
  return analyte ? { hu: analyte.hu, en: analyte.en } : null;
}
