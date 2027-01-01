import type { RehabPlanDto } from '@consilium/shared';
import { daysBetween } from '../../core/dates';

/** "3. hét": the first seven days are week one. */
export const weekNumber = (startedOn: string, today: string): number =>
  Math.max(0, Math.floor(daysBetween(startedOn, today) / 7)) + 1;

export function todayTotals({ exercises }: RehabPlanDto): {
  done: number;
  target: number;
} {
  return {
    done: exercises.reduce((sum, { doneToday }) => sum + doneToday, 0),
    target: exercises.reduce((sum, { timesPerDay }) => sum + timesPerDay, 0),
  };
}

/** Bars of the week, in percent of the plan or of the best day above it. */
export function weekBars(
  plan: RehabPlanDto,
): { day: string; times: number; percent: number }[] {
  const full = Math.max(
    1,
    todayTotals(plan).target,
    ...plan.week.map(({ times }) => times),
  );
  return plan.week.map(({ day, times }) => ({
    day,
    times,
    percent: Math.round((times / full) * 100),
  }));
}

/** Tapping the nth button: does up to it, or takes it and the later ones back. */
export const timesAfterTap = (done: number, tapped: number): number =>
  tapped <= done ? tapped - 1 : tapped;
