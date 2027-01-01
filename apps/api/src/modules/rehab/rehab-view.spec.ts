import type { RehabExerciseRow, RehabPlanRow } from '../../db/schema';
import { closedPlans, rehabPlan } from './rehab-view';

const stamps = { createdAt: new Date(0), updatedAt: new Date(0) };
const plan: RehabPlanRow = {
  ...stamps,
  id: 'p',
  userId: 'u',
  title: 'Jobb csukló',
  startedOn: '2026-10-26',
  endedOn: null,
  note: null,
  sourceDocumentId: null,
};
const exercise = (
  id: string,
  timesPerDay: number,
  endedOn: string | null = null,
): RehabExerciseRow => ({
  ...stamps,
  id,
  userId: 'u',
  planId: 'p',
  name: id,
  amount: '3 × 10',
  timesPerDay,
  instructions: null,
  endedOn,
});
const today = '2026-11-18';

describe('rehabPlan', () => {
  const view = rehabPlan(
    { plan, sourceTitle: null },
    [exercise('a', 3), exercise('b', 2), exercise('old', 1, '2026-11-17')],
    [
      { exerciseId: 'a', day: today, times: 2 },
      { exerciseId: 'b', day: today, times: 4 },
      { exerciseId: 'a', day: '2026-11-16', times: 3 },
      { exerciseId: 'old', day: '2026-11-16', times: 1 },
    ],
    today,
  );

  it('ticks no more than the times of a day', () => {
    expect(view.exercises.map(({ id, doneToday }) => [id, doneToday])).toEqual([
      ['a', 2],
      ['b', 2],
    ]);
  });

  it('counts an exercise taken off on the days it was done', () => {
    expect(view.week).toHaveLength(7);
    expect(view.week[0]).toEqual({ day: '2026-11-12', times: 0 });
    expect(view.week[4]).toEqual({ day: '2026-11-16', times: 4 });
    expect(view.week[6]?.day).toBe(today);
  });

  it('lists only ended plans as closed', () => {
    const ended = { ...plan, id: 'q', endedOn: '2026-09-01' };
    expect(closedPlans([plan, ended]).map(({ id }) => id)).toEqual(['q']);
  });
});
