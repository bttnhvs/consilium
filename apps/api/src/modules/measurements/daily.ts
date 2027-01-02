import {
  type DailyKind,
  type DailyTotalDto,
  KIND_METRIC,
  type ReadingDto,
} from '@consilium/shared';
import { addDays } from '../../common/dates';
import { dayOf } from '../conversations/day';
import { mainValue, mean } from './summary';

/**
 * One reading for each day with data, newest first. The phone counts more
 * than what was typed in for the same day: adding both would double it.
 */
export function dailyReadings(
  kind: DailyKind,
  readings: readonly ReadingDto[],
): ReadingDto[] {
  const days = new Map<string, ReadingDto[]>();
  for (const reading of readings) {
    const day = dayOf(new Date(reading.measuredAt));
    days.set(day, [...(days.get(day) ?? []), reading]);
  }
  return [...days]
    .sort(([a], [b]) => b.localeCompare(a))
    .flatMap(([day, all]) => {
      const synced = all.filter((r) => r.source === 'health_connect');
      // The phone sends each sleep of the day. Its steps, and whatever was
      // typed in, are totals already: the newest one replaces the others.
      const parts =
        kind === 'sleep' && synced.length > 0
          ? withoutOverlap(synced)
          : (synced.length > 0 ? synced : all).slice(0, 1);
      const [first] = parts;
      if (!first) return [];
      const value = parts.reduce((sum, r) => sum + mainValue(kind, r), 0);
      return [
        {
          id: first.id,
          // Noon is the same day in Hungary and in UTC.
          measuredAt: `${day}T12:00:00.000Z`,
          source: first.source,
          device: first.device,
          values: { [KIND_METRIC[kind]]: value },
        },
      ];
    });
}

/** Two apps may have recorded the same night: the longer one is kept. */
function withoutOverlap(sleeps: readonly ReadingDto[]): ReadingDto[] {
  const span = (r: ReadingDto) => {
    const end = Date.parse(r.measuredAt);
    return { start: end - mainValue('sleep', r) * 60_000, end };
  };
  const kept: ReadingDto[] = [];
  const longestFirst = [...sleeps].sort(
    (a, b) => mainValue('sleep', b) - mainValue('sleep', a),
  );
  for (const sleep of longestFirst) {
    const { start, end } = span(sleep);
    const overlaps = kept.map(span).some((k) => start < k.end && k.start < end);
    if (!overlaps) kept.push(sleep);
  }
  return kept;
}

/** Steps of today are still being counted; a night is over when it is sent. */
export const isOpen = (kind: DailyKind, day: string, today: string): boolean =>
  kind === 'steps' && day >= today;

export const wholeDays = (
  kind: DailyKind,
  days: readonly ReadingDto[],
  today: string,
): ReadingDto[] =>
  days.filter((r) => !isOpen(kind, r.measuredAt.slice(0, 10), today));

/**
 * The bars of the chart since `from`. `days` must reach a week further back,
 * or the averages of the first days are wrong.
 */
export function dailyTotals(
  kind: DailyKind,
  days: readonly ReadingDto[],
  from: string,
  today: string,
): DailyTotalDto[] {
  const all = days
    .map((r) => ({ day: r.measuredAt.slice(0, 10), value: mainValue(kind, r) }))
    .reverse();
  return all
    .filter(({ day }) => day >= from)
    .map(({ day, value }) => {
      const start = addDays(day, -6);
      const week = all.filter((d) => d.day >= start && d.day <= day);
      return {
        day,
        value,
        average: isOpen(kind, day, today)
          ? null
          : Math.round(mean(week.map((d) => d.value))),
      };
    });
}
