import type { MeasurementValues, ReadingDto } from '@consilium/shared';
import { toReadings } from './readings';
import { summarize, weeklyAverage } from './summary';

const reading = (day: number, values: MeasurementValues): ReadingDto => ({
  id: String(day),
  measuredAt: new Date(Date.UTC(2026, 9, day, 6)).toISOString(),
  source: 'manual',
  device: null,
  values,
});

describe('summarize', () => {
  it('averages pressure and keeps the two numbers of a reading together', () => {
    const stats = summarize('blood_pressure', [
      reading(1, { bp_systolic: 118, bp_diastolic: 90, heart_rate: 60 }),
      reading(2, { bp_systolic: 131, bp_diastolic: 78 }),
    ]);
    expect(stats).toEqual({
      count: 2,
      average: { bp_systolic: 125, bp_diastolic: 84, heart_rate: 60 },
      lowest: { bp_systolic: 118, bp_diastolic: 90, heart_rate: 60 },
      highest: { bp_systolic: 131, bp_diastolic: 78 },
    });
  });

  it('leaves out numbers of another kind, and has nothing for no readings', () => {
    expect(
      summarize('weight', [reading(1, { weight_kg: 63, body_fat_pct: 24 })])
        ?.average,
    ).toEqual({ weight_kg: 63 });
    expect(summarize('weight', [])).toBeNull();
  });
});

describe('weeklyAverage', () => {
  it('uses the week before the period but does not show it', () => {
    const points = weeklyAverage(
      'weight',
      [
        reading(10, { weight_kg: 66 }),
        reading(5, { weight_kg: 64 }),
        reading(1, { weight_kg: 60 }),
      ],
      new Date(Date.UTC(2026, 9, 4)),
    );
    expect(points.map((p) => p.value)).toEqual([62, 65]);
  });

  it('counts two readings of the same moment in both averages', () => {
    const points = weeklyAverage(
      'weight',
      [reading(5, { weight_kg: 64 }), reading(5, { weight_kg: 66 })],
      new Date(Date.UTC(2026, 9, 4)),
    );
    expect(points.map((p) => p.value)).toEqual([65, 65]);
  });
});

describe('toReadings', () => {
  const row = {
    measuredAt: new Date('2026-10-01T06:00:00Z'),
    source: 'health_connect' as const,
    device: 'OMRON connect',
    externalId: 'r1',
  };

  it('joins the rows of a reading and skips deleted ones', () => {
    const rows = [
      { ...row, id: 'b', metric: 'bp_systolic' as const, value: 120 },
      { ...row, id: 'a', metric: 'bp_diastolic' as const, value: 80 },
      {
        ...row,
        id: 'c',
        externalId: 'r2',
        metric: 'bp_systolic' as const,
        value: null,
      },
    ];
    expect(toReadings(rows)).toEqual([
      expect.objectContaining({
        id: 'a',
        values: { bp_systolic: 120, bp_diastolic: 80 },
      }),
    ]);
  });
});
