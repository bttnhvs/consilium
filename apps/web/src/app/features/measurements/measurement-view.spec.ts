import type { MeasurementsDto, ReadingDto } from '@consilium/shared';
import { formatWhen } from '../../shared/ui/format/when.pipe';
import { changeText, chartSeries, mainText } from './measurement-view';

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
