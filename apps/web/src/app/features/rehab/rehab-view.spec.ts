import type { RehabPlanDto } from '@consilium/shared';
import { timesAfterTap, weekBars, weekNumber } from './rehab-view';

describe('rehabilitation view', () => {
  it('counts weeks from the first day', () => {
    expect(weekNumber('2026-10-26', '2026-10-26')).toBe(1);
    expect(weekNumber('2026-10-26', '2026-11-01')).toBe(1);
    expect(weekNumber('2026-10-26', '2026-11-18')).toBe(4);
    // Started "tomorrow" in another time zone.
    expect(weekNumber('2026-10-27', '2026-10-26')).toBe(1);
  });

  it('ticks up to the tapped one and back', () => {
    expect(timesAfterTap(0, 2)).toBe(2);
    expect(timesAfterTap(2, 2)).toBe(1);
    expect(timesAfterTap(3, 1)).toBe(0);
  });

  it('draws bars against the plan, and a day above it still fits', () => {
    const plan = {
      exercises: [{ timesPerDay: 4, doneToday: 2 }],
      week: [
        { day: '2026-11-17', times: 8 },
        { day: '2026-11-18', times: 2 },
      ],
    } as RehabPlanDto;
    expect(weekBars(plan).map(({ percent }) => percent)).toEqual([100, 25]);
  });
});
