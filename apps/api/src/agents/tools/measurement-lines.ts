import {
  KIND_METRIC,
  isDailyKind,
  type Locale,
  type MeasurementKind,
  type MeasurementStats,
  type MeasurementValues,
  METRIC_LIMITS,
  type ReadingDto,
} from '@consilium/shared';
import {
  DAY_MS,
  mainValue,
  summarize,
} from '../../modules/measurements/summary';

/** Newest readings listed one by one; the weekly averages cover the rest. */
const MAX_READINGS = 14;
/** Shorter periods are readable without weekly averages. */
const MIN_WEEKS = 2;

/** In the user's language, because models carry these words into the answer. */
const TEXT = {
  hu: {
    units: { weight: 'kg', body_fat: '%', blood_pressure: 'Hgmm' },
    perMinute: '/perc',
    pulse: 'pulzus',
    steps: 'lépés',
    hours: 'óra',
    minutes: 'perc',
    dailyAverage: (count: number) => `napi átlag (${count} nap adatából)`,
    average: (count: number) => `átlag (${count} mérés)`,
    highest: 'legmagasabb',
    lowest: 'legalacsonyabb',
    change: (from: string, to: string) => `változás ${from} és ${to} között`,
    week: (from: string, to: string, count: number) =>
      `${from} – ${to} átlaga (${count} mérés)`,
    weekly: 'heti átlag az időszak elején → a végén',
  },
  en: {
    units: { weight: 'kg', body_fat: '%', blood_pressure: 'mmHg' },
    perMinute: '/min',
    pulse: 'pulse',
    steps: 'steps',
    hours: 'h',
    minutes: 'min',
    dailyAverage: (count: number) => `daily average (days with data: ${count})`,
    average: (count: number) => `average (readings: ${count})`,
    highest: 'highest',
    lowest: 'lowest',
    change: (from: string, to: string) => `change from ${from} to ${to}`,
    week: (from: string, to: string, count: number) =>
      `average of ${from} – ${to} (readings: ${count})`,
    weekly: 'weekly average at the start of the period → at its end',
  },
} satisfies Record<Locale, unknown>;

/**
 * A measurement series as text: what the model reads, quotes, and what its
 * quotes are checked against. Every number in it is calculated here.
 */
export function measurementLines(
  kind: MeasurementKind,
  /** Newest first, at least one. */
  readings: readonly ReadingDto[],
  stats: MeasurementStats,
  to: Date,
  locale: Locale,
): string[] {
  const words = TEXT[locale];
  const { decimals } = METRIC_LIMITS[KIND_METRIC[kind]];
  const number = (value: number | undefined) =>
    (value ?? 0).toFixed(decimals).replace('.', locale === 'hu' ? ',' : '.');
  const day = (at: string | number) => {
    const iso = new Date(at).toISOString().slice(0, 10);
    return locale === 'hu' ? `${iso.replace(/-/g, '. ')}.` : iso;
  };
  const withUnit = (value: number | undefined): string => {
    switch (kind) {
      case 'pulse':
        return `${number(value)}${words.perMinute}`;
      case 'steps':
        return `${number(value)} ${words.steps}`;
      case 'sleep': {
        const minutes = Math.abs(value ?? 0);
        const sign = (value ?? 0) < 0 ? '-' : '';
        return `${sign}${Math.floor(minutes / 60)} ${words.hours} ${minutes % 60} ${words.minutes}`;
      }
      default:
        return `${number(value)} ${words.units[kind]}`;
    }
  };
  const text = (values: MeasurementValues) => {
    if (kind !== 'blood_pressure') return withUnit(values[KIND_METRIC[kind]]);
    const pulse =
      values.heart_rate === undefined
        ? ''
        : `, ${words.pulse} ${values.heart_rate}${words.perMinute}`;
    return `${values.bp_systolic}/${values.bp_diastolic} ${words.units[kind]}${pulse}`;
  };
  const extreme = (name: string, values: MeasurementValues) => {
    const value = values[KIND_METRIC[kind]];
    const reading = readings.find((r) => mainValue(kind, r) === value);
    const when = reading ? ` (${day(reading.measuredAt)})` : '';
    return `${name}${when}: ${text(values)}`;
  };

  const lines = [
    `${(isDailyKind(kind) ? words.dailyAverage : words.average)(stats.count)}: ${text(stats.average)}`,
    extreme(words.highest, stats.highest),
    extreme(words.lowest, stats.lowest),
  ];
  const newest = readings[0];
  const oldest = readings.at(-1);
  if (newest && oldest && newest !== oldest && kind !== 'blood_pressure') {
    const change = mainValue(kind, newest) - mainValue(kind, oldest);
    const values = [oldest, newest].map((r) => text(r.values)).join(' → ');
    lines.push(
      `${words.change(day(oldest.measuredAt), day(newest.measuredAt))}: ${withUnit(change)} (${values})`,
    );
  }
  const weeks = weekly(kind, readings, to);
  const lastWeek = weeks[0];
  const firstWeek = weeks.at(-1);
  if (weeks.length >= MIN_WEEKS && firstWeek && lastWeek) {
    lines.splice(
      1,
      0,
      `${words.weekly}: ${text(firstWeek.stats.average)} → ${text(lastWeek.stats.average)}`,
    );
    lines.push(
      ...weeks.map(
        ({ from, until, stats: week }) =>
          `${words.week(day(from), day(until), week.count)}: ${text(week.average)}`,
      ),
    );
  }
  lines.push(
    ...readings
      .slice(0, MAX_READINGS)
      .map((r) => `${day(r.measuredAt)}: ${text(r.values)}`),
  );
  return lines;
}

/** Seven-day blocks counted back from the end, newest first. */
function weekly(
  kind: MeasurementKind,
  readings: readonly ReadingDto[],
  to: Date,
) {
  const blocks = new Map<number, ReadingDto[]>();
  for (const reading of readings) {
    const age = to.getTime() - Date.parse(reading.measuredAt);
    const index = Math.floor(age / (7 * DAY_MS));
    blocks.set(index, [...(blocks.get(index) ?? []), reading]);
  }
  return [...blocks].flatMap(([index, block]) => {
    const stats = summarize(kind, block);
    const until = to.getTime() - index * 7 * DAY_MS;
    return stats ? [{ from: until - 7 * DAY_MS, until, stats }] : [];
  });
}
