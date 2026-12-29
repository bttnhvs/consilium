import {
  batches,
  type PhoneSample,
  pulseWindows,
  toReadings,
} from './phone-readings';

const OMRON = 'com.omronhealthcare.omronconnect';
const sample = (over: Partial<PhoneSample>): PhoneSample => ({
  value: 0,
  startDate: '2026-12-01T07:00:00Z',
  platformId: 'record-1',
  sourceId: OMRON,
  sourceName: OMRON,
  ...over,
});
const pressure = (over: Partial<PhoneSample> = {}) =>
  sample({ systolic: 118.4, diastolic: 76, ...over });
const none = { pressures: [], pulses: [], weights: [], fats: [] };

describe('toReadings', () => {
  it('joins the nearest pulse of the same app to a blood pressure', () => {
    const [reading] = toReadings({
      ...none,
      pressures: [pressure()],
      pulses: [
        sample({ value: 90, startDate: '2026-12-01T07:01:30Z' }),
        sample({ value: 64, startDate: '2026-12-01T07:00:10Z' }),
        sample({ value: 120, sourceId: 'com.example.watch' }),
      ],
    });
    expect(reading).toEqual({
      externalId: 'record-1',
      measuredAt: '2026-12-01T07:00:00Z',
      device: 'OMRON connect',
      values: { bp_systolic: 118, bp_diastolic: 76, heart_rate: 64 },
    });
  });

  it('keeps a blood pressure without a pulse near it', () => {
    const [reading] = toReadings({
      ...none,
      pressures: [pressure()],
      pulses: [sample({ value: 64, startDate: '2026-12-01T07:10:00Z' })],
    });
    expect(reading?.values).toEqual({ bp_systolic: 118, bp_diastolic: 76 });
  });

  it('leaves out what the server would refuse, and keeps the rest', () => {
    const readings = toReadings({
      pulses: [],
      pressures: [
        pressure({ systolic: 70, diastolic: 110 }),
        pressure({ systolic: undefined }),
      ],
      weights: [
        sample({ value: 0 }),
        sample({ value: 63, platformId: undefined }),
        sample({ value: 63, startDate: '2999-01-01T00:00:00Z' }),
        sample({ value: 63.449, platformId: 'good' }),
      ],
      fats: [sample({ value: 27.36, startDate: '2026-11-30T07:00:00Z' })],
    });
    expect(readings.map((r) => r.values)).toEqual([
      { body_fat_pct: 27.4 },
      { weight_kg: 63.4 },
    ]);
  });

  it('names the device, but never by a package name', () => {
    const device = (over: Partial<PhoneSample>) =>
      toReadings({ ...none, weights: [sample({ value: 63, ...over })] })[0]
        ?.device;
    expect(device({ sourceId: 'com.xiaomi.hm.health' })).toBe('Zepp Life');
    expect(
      device({ sourceId: 'com.example', sourceName: 'Example Scale 2' }),
    ).toBe('Example Scale 2');
    expect(
      device({ sourceId: 'com.example', sourceName: 'com.example' }),
    ).toBeNull();
  });
});

describe('pulseWindows', () => {
  it('shares a window between measurements taken in a row', () => {
    const windows = pulseWindows([
      pressure({ startDate: '2026-12-01T19:00:00Z' }),
      pressure({ startDate: '2026-12-01T07:00:00Z' }),
      pressure({ startDate: '2026-12-01T07:03:00Z' }),
    ]);
    expect(windows.map((w) => w.from.toISOString())).toEqual([
      '2026-12-01T06:58:00.000Z',
      '2026-12-01T18:58:00.000Z',
    ]);
    expect(windows[0]?.to.toISOString()).toBe('2026-12-01T07:05:00.001Z');
  });
});

it('batches() keeps every item once', () => {
  expect(batches([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  expect(batches([], 2)).toEqual([]);
});
