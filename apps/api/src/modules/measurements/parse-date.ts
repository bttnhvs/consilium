import type { DateOrder } from '@consilium/shared';
import { fold } from '../search/query-words';
import type { LocalTime } from './local-time';

/** Month names in English and Hungarian, by their first three letters. */
const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  maj: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  sze: 9,
  oct: 10,
  okt: 10,
  nov: 11,
  dec: 12,
};

interface DateParts {
  year: number;
  month: number;
  day: number;
}

const YEAR_FIRST = /^(\d{4})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})(?!\d)/;
const YEAR_LAST = /^(\d{1,2})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{4})(?!\d)/;
const YEAR_FIRST_NAMED = /^(\d{4})\.?\s*([a-z]{3,})\.?\s*(\d{1,2})(?!\d)/;
const DAY_FIRST_NAMED = /^(\d{1,2})\.?[\s-]*([a-z]{3,})\.?,?[\s-]*(\d{4})/;
const MONTH_FIRST_NAMED =
  /^([a-z]{3,})\.?\s*(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})/;
const TIME =
  /(\d{1,2})[:.](\d{2})(?:[:.](\d{2})(?:[.,]\d+)?)?\s*(am|pm|de|du)?\.?\s*(z|[+-]\d{2}:?\d{2})?\s*$/;

/** Longer cells are no dates, and would keep the patterns busy. */
const MAX_LENGTH = 64;
const tidy = (cell: string) => cell.trim().replace(/\s+/g, ' ');

/** Does it decide, or leave open, whether the day or the month comes first? */
export function orderHint(text: string): DateOrder | 'either' | null {
  const match = YEAR_LAST.exec(text.trim());
  if (!match) return null;
  const [first, second] = [Number(match[1]), Number(match[2])];
  if (first > 12) return 'dmy';
  if (second > 12) return 'mdy';
  return first === second ? null : 'either';
}

function parseDay(text: string, order: DateOrder): [DateParts, string] | null {
  const named = (name: string) => MONTHS[name.slice(0, 3)] ?? 0;
  // The three groups of each pattern, in the order they are written.
  const patterns: [RegExp, (a: string, b: string, c: string) => DateParts][] = [
    [YEAR_FIRST, (y, m, d) => ({ year: +y, month: +m, day: +d })],
    [
      YEAR_LAST,
      (a, b, y) =>
        order === 'dmy'
          ? { year: +y, month: +b, day: +a }
          : { year: +y, month: +a, day: +b },
    ],
    [YEAR_FIRST_NAMED, (y, m, d) => ({ year: +y, month: named(m), day: +d })],
    [DAY_FIRST_NAMED, (d, m, y) => ({ year: +y, month: named(m), day: +d })],
    [MONTH_FIRST_NAMED, (m, d, y) => ({ year: +y, month: named(m), day: +d })],
  ];
  for (const [pattern, read] of patterns) {
    const match = pattern.exec(text);
    if (match) {
      const [all, a = '', b = '', c = ''] = match;
      return [read(a, b, c), text.slice(all.length)];
    }
  }
  return null;
}

export interface ParsedTime extends LocalTime {
  /** Minutes ahead of UTC when the file says so ("+02:00", "Z"). */
  offset: number | null;
}

/**
 * "2026.08.02. 7:12", "02/08/2026 07:12", "Aug 2, 2026 7:12 PM",
 * "2026-08-02T07:12:00+02:00". Without a time it is noon, so the day stays
 * right. Null when it is not a date.
 */
export function parseDateTime(
  date: string,
  time: string,
  order: DateOrder,
): ParsedTime | null {
  if (date.length > MAX_LENGTH || time.length > MAX_LENGTH) return null;
  const parsed = parseDay(fold(tidy(date)), order);
  if (!parsed) return null;
  const [day, rest] = parsed;
  const clock = fold(tidy(`${rest} ${time}`)).replace(/^[\s.,t]+/, '');
  if (clock.trim() === '') {
    return { ...day, hour: 12, minute: 0, second: 0, offset: null };
  }
  const match = TIME.exec(clock);
  if (!match) return null;
  let hour = Number(match[1]);
  const half = match[4];
  if ((half === 'pm' || half === 'du') && hour < 12) hour += 12;
  if ((half === 'am' || half === 'de') && hour === 12) hour = 0;
  return {
    ...day,
    hour,
    minute: Number(match[2]),
    second: Number(match[3] ?? 0),
    offset: toOffset(match[5]),
  };
}

function toOffset(zone: string | undefined): number | null {
  if (!zone) return null;
  if (zone === 'z') return 0;
  const digits = zone.replace(/\D/g, '');
  const minutes = Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2));
  return zone.startsWith('-') ? -minutes : minutes;
}
