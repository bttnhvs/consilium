import type { MeasurementValues, ReadingDto } from '@consilium/shared';
import { summarize } from '../../modules/measurements/summary';
import { measurementLines } from './measurement-lines';

const to = new Date('2026-12-28T10:00:00Z');
const reading = (day: string, values: MeasurementValues): ReadingDto => ({
  id: day,
  measuredAt: `${day}T07:00:00.000Z`,
  source: 'manual',
  device: null,
  values,
});
const lines = (
  kind: Parameters<typeof summarize>[0],
  readings: ReadingDto[],
  locale: 'hu' | 'en' = 'hu',
) => {
  const stats = summarize(kind, readings);
  if (!stats) throw new Error('no readings');
  return measurementLines(kind, readings, stats, to, locale);
};

it('gives averages, extremes with their day and the change', () => {
  expect(
    lines('weight', [
      reading('2026-12-27', { weight_kg: 62.8 }),
      reading('2026-12-26', { weight_kg: 63.4 }),
    ]),
  ).toEqual([
    'átlag (2 mérés): 63,1 kg',
    'legmagasabb (2026. 12. 26.): 63,4 kg',
    'legalacsonyabb (2026. 12. 27.): 62,8 kg',
    'változás 2026. 12. 26. és 2026. 12. 27. között: -0,6 kg (63,4 kg → 62,8 kg)',
    '2026. 12. 27.: 62,8 kg',
    '2026. 12. 26.: 63,4 kg',
  ]);
});

it('adds weekly averages when there are several weeks', () => {
  const readings = [
    reading('2026-12-27', { bp_systolic: 120, bp_diastolic: 80 }),
    reading('2026-12-15', {
      bp_systolic: 130,
      bp_diastolic: 84,
      heart_rate: 66,
    }),
  ];
  const result = lines('blood_pressure', readings, 'en');
  expect(result[1]).toBe(
    'weekly average at the start of the period → at its end: 130/84 mmHg, pulse 66/min → 120/80 mmHg',
  );
  expect(result).toContain(
    'average of 2026-12-21 – 2026-12-28 (readings: 1): 120/80 mmHg',
  );
  expect(result).toContain(
    'average of 2026-12-14 – 2026-12-21 (readings: 1): 130/84 mmHg, pulse 66/min',
  );
});

it('writes sleep in hours and minutes, and days instead of readings', () => {
  expect(
    lines('sleep', [
      reading('2026-12-27', { sleep_minutes: 425 }),
      reading('2026-12-26', { sleep_minutes: 455 }),
    ]),
  ).toEqual([
    'napi átlag (2 nap adatából): 7 óra 20 perc',
    'legmagasabb (2026. 12. 26.): 7 óra 35 perc',
    'legalacsonyabb (2026. 12. 27.): 7 óra 5 perc',
    'változás 2026. 12. 26. és 2026. 12. 27. között: -0 óra 30 perc (7 óra 35 perc → 7 óra 5 perc)',
    '2026. 12. 27.: 7 óra 5 perc',
    '2026. 12. 26.: 7 óra 35 perc',
  ]);
  expect(
    lines('steps', [reading('2026-12-27', { steps: 7058 })], 'en')[0],
  ).toBe('daily average (days with data: 1): 7058 steps');
});
