import type {
  DailyKind,
  MeasurementSource,
  ReadingDto,
} from '@consilium/shared';
import { dailyReadings, dailyTotals, wholeDays } from './daily';

const reading = (
  kind: DailyKind,
  measuredAt: string,
  value: number,
  source: MeasurementSource = 'health_connect',
): ReadingDto => ({
  id: measuredAt,
  measuredAt,
  source,
  device: null,
  values: kind === 'sleep' ? { sleep_minutes: value } : { steps: value },
});
const sleeps = (...readings: ReadingDto[]) =>
  dailyReadings('sleep', readings).map((r) => [
    r.measuredAt.slice(0, 10),
    r.values.sleep_minutes,
  ]);

describe('dailyReadings', () => {
  it('counts sleep to the Hungarian day of waking and adds a nap', () => {
    expect(
      sleeps(
        reading('sleep', '2026-11-15T14:00:00.000Z', 40),
        reading('sleep', '2026-11-15T05:30:00.000Z', 420),
        // Half past eleven at night in Hungary.
        reading('sleep', '2026-11-14T22:30:00.000Z', 60),
      ),
    ).toEqual([
      ['2026-11-15', 460],
      ['2026-11-14', 60],
    ]);
    // Half past midnight in Hungary, still the day before in UTC.
    expect(sleeps(reading('sleep', '2026-11-14T23:30:00.000Z', 60))).toEqual([
      ['2026-11-15', 60],
    ]);
  });

  it('does not add the same night of two apps', () => {
    expect(
      sleeps(
        reading('sleep', '2026-11-15T05:35:00.000Z', 400),
        reading('sleep', '2026-11-15T05:30:00.000Z', 420),
      ),
    ).toEqual([['2026-11-15', 420]]);
  });

  it('prefers the phone to what was typed in, and the later of two entries', () => {
    const typed = reading('sleep', '2026-11-15T11:00:00.000Z', 480, 'manual');
    const later = { ...typed, id: 'b', values: { sleep_minutes: 450 } };
    expect(sleeps(later, typed)).toEqual([['2026-11-15', 450]]);
    expect(
      sleeps(typed, reading('sleep', '2026-11-15T05:30:00.000Z', 420)),
    ).toEqual([['2026-11-15', 420]]);
  });
});

describe('dailyTotals', () => {
  const days = dailyReadings('steps', [
    reading('steps', '2026-11-17T09:00:00.000Z', 1000),
    reading('steps', '2026-11-16T11:00:00.000Z', 8000),
    reading('steps', '2026-11-14T11:00:00.000Z', 6000),
    reading('steps', '2026-11-10T11:00:00.000Z', 4000),
    reading('steps', '2026-11-09T11:00:00.000Z', 90_000),
  ]);

  it('averages seven calendar days and never the unfinished one', () => {
    expect(dailyTotals('steps', days, '2026-11-14', '2026-11-17')).toEqual([
      { day: '2026-11-14', value: 6000, average: 33_333 },
      { day: '2026-11-16', value: 8000, average: 6000 },
      { day: '2026-11-17', value: 1000, average: null },
    ]);
  });

  it('leaves today out of steps but not out of sleep', () => {
    expect(wholeDays('steps', days, '2026-11-17')).toHaveLength(4);
    const night = dailyReadings('sleep', [
      reading('sleep', '2026-11-17T05:00:00.000Z', 400),
    ]);
    expect(wholeDays('sleep', night, '2026-11-17')).toHaveLength(1);
  });
});
