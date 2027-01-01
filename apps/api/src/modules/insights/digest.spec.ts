import type { MeasurementValues, ReadingDto } from '@consilium/shared';
import { digestOf, lastWeek, weekBounds } from './digest';

const pressure = (high: number, low: number) =>
  ({
    measuredAt: '2026-11-10T06:00:00.000Z',
    values: { bp_systolic: high, bp_diastolic: low } as MeasurementValues,
  }) as ReadingDto;

describe('weekly digest', () => {
  it.each([
    ['2026-11-16', '2026-11-09', '2026-11-15'], // Monday
    ['2026-11-22', '2026-11-09', '2026-11-15'], // Sunday
    ['2027-01-01', '2026-12-21', '2026-12-27'],
  ] as const)('on %s it is about %s to %s', (today, from, to) => {
    expect(lastWeek(today)).toEqual({ from, to });
  });

  it('follows Hungarian midnight, also over a clock change', () => {
    const { before, start, end } = weekBounds('2026-10-19');
    expect(before.toISOString()).toBe('2026-10-11T22:00:00.000Z');
    expect(start.toISOString()).toBe('2026-10-18T22:00:00.000Z');
    // Summer time ended on 25 October.
    expect(end.toISOString()).toBe('2026-10-25T22:59:59.999Z');
  });

  it('compares the averages and counts very high readings', () => {
    expect(
      digestOf(
        'blood_pressure',
        [pressure(120, 80), pressure(182, 100)],
        [pressure(130, 84)],
      ),
    ).toEqual({
      kind: 'blood_pressure',
      count: 2,
      average: { bp_systolic: 151, bp_diastolic: 90 },
      before: { bp_systolic: 130, bp_diastolic: 84 },
      veryHigh: 1,
    });
  });

  it('makes nothing of a week without data', () => {
    expect(digestOf('weight', [], [pressure(120, 80)])).toBeNull();
  });
});
