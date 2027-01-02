import type {
  DateOrder,
  ImportOptions,
  ImportProblem,
  ImportRole,
  MeasurementMetric,
  MeasurementValues,
} from '@consilium/shared';
import { measurementMetrics, valuesProblem } from '@consilium/shared';
import { fold } from '../search/query-words';
import { isRealTime, zonedTime } from './local-time';
import { orderHint, parseDateTime } from './parse-date';
import { readCsv } from './read-csv';
import { type NewReading, roundValues } from './readings';

const MAX_COLUMNS = 100;

export interface ParsedImport {
  columns: { name: string; role: ImportRole }[];
  dateOrderNeeded: boolean;
  dateOrder: DateOrder | null;
  readings: NewReading[];
  problems: { line: number; reason: ImportProblem }[];
}

/** Recognised from the header, in this order; pounds are not kilograms. */
const ROLE_NAMES: [ImportRole, RegExp][] = [
  ['skip', /\b(lbs?|font|kpa|atlag|average|avg|mean)\b/],
  ['bp_systolic', /\bsys|szisztol|\bsbp\b/],
  ['bp_diastolic', /\bdia|\bdbp\b/],
  ['body_fat_pct', /zsir|fat/],
  ['heart_rate', /pulzus|pulse|heart ?rate|\bbpm\b|\bhr\b/],
  ['weight_kg', /testsuly|\bsuly|weight|\bkg\b/],
  ['time', /^(ido|time|idopont|ora)\b(?!.*(date|datum))/],
  ['when', /datum|date|mikor|ideje|timestamp|measured|\bnap\b|\bday\b|\btime/],
];

export function guessRoles(names: readonly string[]): ImportRole[] {
  const taken = new Set<ImportRole>();
  const roles = names.map((name): ImportRole => {
    const plain = fold(name).replace(/_/g, ' ').trim();
    const role = ROLE_NAMES.find(([, pattern]) => pattern.test(plain))?.[0];
    if (!role || role === 'skip' || taken.has(role)) return 'skip';
    taken.add(role);
    return role;
  });
  // A single "Time" column holds the date as well.
  return taken.has('when')
    ? roles
    : roles.map((role) => (role === 'time' ? 'when' : role));
}

const number = (cell: string): number | undefined => {
  const match = /^[^\d-]*(-?\d+(?:[.,]\d+)?)/.exec(cell.replace(/\s/g, ''));
  const value = match ? Number(match[1]?.replace(',', '.')) : 0;
  // Scales write 0 when they could not measure the body fat.
  return value === 0 ? undefined : value;
};

/**
 * Reads a CSV export of any app: finds the columns by name (or takes the
 * roles the user chose), reads every line on its own and says which it could
 * not use. Pure: stores nothing.
 */
export function parseImport(
  text: string,
  options: ImportOptions,
  now: Date,
): ParsedImport {
  const [header, ...rows] = readCsv(text);
  // Nobody maps more columns than this; the rest is ignored.
  const names = header?.cells.slice(0, MAX_COLUMNS) ?? [];
  const guessed = guessRoles(names);
  const roles = names.map((_, i) => options.roles?.[i] ?? guessed[i] ?? 'skip');
  const columns = names.map((name, i) => ({ name, role: roles[i] ?? 'skip' }));
  const when = roles.indexOf('when');
  const time = roles.indexOf('time');

  const hints = new Set(rows.map(({ cells }) => orderHint(cells[when] ?? '')));
  const decided = hints.has('dmy') ? 'dmy' : hints.has('mdy') ? 'mdy' : null;
  const dateOrderNeeded = !decided && hints.has('either');
  const dateOrder = options.dateOrder ?? decided;

  const readings: NewReading[] = [];
  const problems: ParsedImport['problems'] = [];
  for (const { line, cells } of rows) {
    const values: MeasurementValues = {};
    for (const [i, role] of roles.entries()) {
      if (!isMetric(role)) continue;
      const value = number(cells[i] ?? '');
      if (value !== undefined) values[role] = value;
    }
    const at = readTime(
      cells[when] ?? '',
      time < 0 ? '' : (cells[time] ?? ''),
      dateOrder ?? 'dmy',
      options.timeZone,
      now,
    );
    const problem = typeof at === 'string' ? at : valuesProblem(values);
    if (problem || typeof at === 'string') {
      problems.push({
        line,
        reason: problem === 'empty' || !problem ? 'no_value' : problem,
      });
      continue;
    }
    const rounded = roundValues(values);
    readings.push({
      externalId: `${at.toISOString()}|${measurementMetrics
        .map((metric) => rounded[metric] ?? '')
        .join('|')}`,
      measuredAt: at,
      device: null,
      values: rounded,
    });
  }
  return { columns, dateOrderNeeded, dateOrder, readings, problems };
}

function isMetric(
  role: ImportRole,
): role is Extract<ImportRole, MeasurementMetric> {
  return (measurementMetrics as readonly string[]).includes(role);
}

function readTime(
  date: string,
  clock: string,
  order: DateOrder,
  timeZone: string,
  now: Date,
): Date | 'missing_date' | 'unknown_date' | 'future' {
  if (date === '') return 'missing_date';
  const parsed = parseDateTime(date, clock, order);
  if (!parsed || !isRealTime(parsed) || parsed.year < 1990) {
    return 'unknown_date';
  }
  const at =
    parsed.offset === null
      ? zonedTime(parsed, timeZone)
      : new Date(zonedTime(parsed, 'UTC').getTime() - parsed.offset * 60_000);
  return at > now ? 'future' : at;
}
