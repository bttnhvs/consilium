import type { MeasurementsDto, ReadingDto } from '@consilium/shared';
import { formatWhen } from '../../shared/ui/format/when.pipe';
import {
  changeText,
  chartSeries,
  dailyBars,
  mainText,
} from './measurement-view';

const reading = (i: number): ReadingDto => ({
  id: String(i),
  measuredAt: new Date(Date.UTC(2026, 9, 30 - i)).toISOString(),
  source: 'manual',
  device: null,
  values: { weight_kg: 63 + i },
});
const data = (count: number): MeasurementsDto => ({
  kind: 'weight',
  days: 30,
  readings: Array.from({ length: count }, (_, i) => reading(i)),
  weekly: [{ at: reading(0).measuredAt, value: 64 }],
  daily: [],
  stats: null,
  hasAny: true,
  lastSyncAt: null,
  veryHigh: null,
});

describe('mainText', () => {
  it('writes values like the device shows them', () => {
    expect(mainText('weight', { weight_kg: 63 }, 'hu')).toBe('63,0');
    expect(mainText('weight', { weight_kg: 63 }, 'en')).toBe('63.0');
    expect(
      mainText('blood_pressure', { bp_systolic: 117, bp_diastolic: 75 }, 'hu'),
    ).toBe('117/75');
  });
});

it('writes sleep in hours and minutes', () => {
  expect(mainText('sleep', { sleep_minutes: 440 }, 'hu')).toBe(
    '7\u00a0ó 20\u00a0p',
  );
  expect(mainText('sleep', { sleep_minutes: 40 }, 'en')).toBe('40\u00a0m');
});

it('has a place for every day, and nothing on a day without data', () => {
  const bars = dailyBars(
    {
      ...data(0),
      kind: 'steps',
      days: 7,
      daily: [{ day: '2026-11-17', value: 500, average: null }],
    },
    '2026-11-17',
  );
  expect(bars.map(({ value }) => value)).toEqual([
    null,
    null,
    null,
    null,
    null,
    null,
    500,
  ]);
  expect(bars[0]?.day).toBe('2026-11-11');
  expect(bars.at(-1)?.open).toBe(true);
});

it('signs a change', () => {
  expect(changeText(-0.8, 'hu')).toBe('−0,8');
  expect(changeText(0.3, 'hu')).toBe('+0,3');
  expect(changeText(0, 'hu')).toBe('0');
});

describe('chartSeries', () => {
  it('draws oldest first, and the average only from enough readings', () => {
    const few = chartSeries(data(3));
    expect(few.map((s) => s.name)).toEqual(['weight']);
    expect(few[0]?.points.map((p) => p.value)).toEqual([65, 64, 63]);
    expect(chartSeries(data(8)).map((s) => s.name)).toEqual([
      'reading',
      'weekly',
    ]);
  });
});

it('says today, yesterday, or the day', () => {
  const now = new Date(2026, 10, 17, 20, 30);
  const at = (...parts: [number, number, number, number, number]) =>
    formatWhen(new Date(...parts).toISOString(), 'hu', now);
  expect(at(2026, 10, 17, 7, 5)).toBe('ma 7:05');
  expect(at(2026, 10, 16, 23, 59)).toBe('tegnap 23:59');
  expect(at(2026, 10, 9, 7, 8)).toBe('nov. 9. 7:08');
  expect(at(2025, 10, 9, 7, 8)).toContain('2025');
});
