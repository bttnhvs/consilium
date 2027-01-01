import type { RehabDto, RehabPlanDto } from '@consilium/shared';
import { addDays } from '../../common/dates';
import type { RehabExerciseRow, RehabPlanRow } from '../../db/schema';
import type { RehabLogRow } from './rehab.repository';

const WEEK = 7;

export const weekStart = (today: string): string => addDays(today, 1 - WEEK);

/** The running plan with the ticks of today and the last seven days. */
export function rehabPlan(
  { plan, sourceTitle }: { plan: RehabPlanRow; sourceTitle: string | null },
  exercises: RehabExerciseRow[],
  log: RehabLogRow[],
  today: string,
): RehabPlanDto {
  const { id, title, startedOn, note, sourceDocumentId } = plan;
  return {
    id,
    title,
    startedOn,
    note,
    sourceDocumentId,
    sourceTitle,
    exercises: exercises
      .filter(({ endedOn }) => endedOn === null)
      .map((exercise) => ({
        id: exercise.id,
        name: exercise.name,
        amount: exercise.amount,
        timesPerDay: exercise.timesPerDay,
        instructions: exercise.instructions,
        // Fewer times a day than before: no more ticks than buttons.
        doneToday: Math.min(
          exercise.timesPerDay,
          log.find(
            ({ exerciseId, day }) =>
              exerciseId === exercise.id && day === today,
          )?.times ?? 0,
        ),
      })),
    week: Array.from({ length: WEEK }, (_, index) => {
      const day = addDays(weekStart(today), index);
      return {
        day,
        times: log
          .filter((row) => row.day === day)
          .reduce((sum, { times }) => sum + times, 0),
      };
    }),
  };
}

export const closedPlans = (plans: RehabPlanRow[]): RehabDto['closed'] =>
  plans.flatMap(({ id, title, startedOn, endedOn }) =>
    endedOn ? [{ id, title, startedOn, endedOn }] : [],
  );
