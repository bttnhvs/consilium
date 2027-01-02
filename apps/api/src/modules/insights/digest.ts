import {
  type DigestKind,
  isVeryHighPressure,
  type ReadingDto,
} from '@consilium/shared';
import { addDays } from '../../common/dates';
import { startOfDay } from '../measurements/local-time';
import { summarize } from '../measurements/summary';

export const digestKinds = ['blood_pressure', 'weight'] as const;

/** Monday and Sunday of the week before the one `today` is in. */
export function lastWeek(today: string): { from: string; to: string } {
  const sinceMonday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const from = addDays(today, -sinceMonday - 7);
  return { from, to: addDays(from, 6) };
}

/** Edges of a week and of the one before it; 1 ms short of the next start. */
export function weekBounds(monday: string): {
  before: Date;
  start: Date;
  end: Date;
} {
  return {
    before: startOfDay(addDays(monday, -7)),
    start: startOfDay(monday),
    end: new Date(startOfDay(addDays(monday, 7)).getTime() - 1),
  };
}

/** Null when nothing was measured that week. */
export function digestOf(
  kind: DigestKind['kind'],
  week: readonly ReadingDto[],
  before: readonly ReadingDto[],
): DigestKind | null {
  const stats = summarize(kind, week);
  return stats
    ? {
        kind,
        count: stats.count,
        average: stats.average,
        before: summarize(kind, before)?.average ?? null,
        veryHigh: week.filter(({ values }) => isVeryHighPressure(values))
          .length,
      }
    : null;
}
