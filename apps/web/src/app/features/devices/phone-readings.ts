import {
  type BatchReading,
  measurementBatchSchema,
  type MeasurementMetric,
  type MeasurementValues,
  METRIC_LIMITS,
} from '@consilium/shared';
import { localToday } from '../../core/dates';
import { timeOfDay } from '../measurements/components/reading-form';

/** The part of a Health Connect sample the sync needs. */
export interface PhoneSample {
  value: number;
  startDate: string;
  /** Id of the Health Connect record. */
  platformId?: string;
  /** Package name of the app that wrote it. */
  sourceId?: string;
  /** Maker and model when known, otherwise the package name. */
  sourceName?: string;
  systolic?: number;
  diastolic?: number;
  /** Sleep: `value` is its length in minutes, the time awake included. */
  endDate?: string;
  stages?: readonly { stage: string; durationMinutes: number }[];
}

/** Steps of a calendar day on the phone. */
export interface DaySteps {
  /** YYYY-MM-DD */
  day: string;
  count: number;
}

export interface PhoneSamples {
  pressures: readonly PhoneSample[];
  pulses: readonly PhoneSample[];
  weights: readonly PhoneSample[];
  fats: readonly PhoneSample[];
  sleeps: readonly PhoneSample[];
  steps: readonly DaySteps[];
}

export interface TimeWindow {
  from: Date;
  to: Date;
}

/** A pulse this close to a blood pressure, from the same app, belongs to it. */
const PULSE_WINDOW_MS = 2 * 60_000;

const APP_NAMES: Record<string, string> = {
  'com.omronhealthcare.omronconnect': 'OMRON connect',
  'jp.co.omron.healthcare.omron_connect': 'OMRON connect',
  'com.xiaomi.hm.health': 'Zepp Life',
  'com.sec.android.app.shealth': 'Samsung Health',
  'com.google.android.apps.fitness': 'Google Fit',
  'com.fitbit.FitbitMobile': 'Fitbit',
};

/**
 * When to look for a pulse. A watch writes thousands of them, so only the
 * minutes around the blood pressures are read; close ones share a window.
 */
export function pulseWindows(pressures: readonly PhoneSample[]): TimeWindow[] {
  const times = pressures
    .map((sample) => Date.parse(sample.startDate))
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  const windows: { from: number; to: number }[] = [];
  for (const time of times) {
    const last = windows.at(-1);
    const from = time - PULSE_WINDOW_MS;
    const to = time + PULSE_WINDOW_MS;
    if (last && from <= last.to) last.to = to;
    else windows.push({ from, to });
  }
  return windows.map(({ from, to }) => ({
    from: new Date(from),
    // The end is exclusive.
    to: new Date(to + 1),
  }));
}

/**
 * The days of the period from their midnight, the last one until its end. A
 * day that began before the period is left out: half of its steps would
 * replace the whole number the server has.
 */
export function localDays(
  from: Date,
  to: Date,
): { day: string; start: Date; end: Date }[] {
  const days = [];
  let start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  if (start < from) start = dayAfter(start);
  while (start < to) {
    const next = dayAfter(start);
    days.push({ day: localToday(start), start, end: next < to ? next : to });
    start = next;
  }
  return days;
}

/**
 * Health Connect samples as readings for POST /measurements/batch, oldest
 * first. What the server would refuse is left out, so that one odd record
 * does not stop the others.
 */
export function toReadings(
  samples: PhoneSamples,
  now = new Date(),
): BatchReading[] {
  return [
    ...samples.pressures.map((sample) => {
      const pulse = pulseOf(sample, samples.pulses);
      return reading(sample, {
        bp_systolic: round('bp_systolic', sample.systolic ?? NaN),
        bp_diastolic: round('bp_diastolic', sample.diastolic ?? NaN),
        ...(pulse === undefined ? {} : { heart_rate: pulse }),
      });
    }),
    ...samples.weights.map((sample) =>
      reading(sample, { weight_kg: round('weight_kg', sample.value) }),
    ),
    ...samples.fats.map((sample) =>
      reading(sample, { body_fat_pct: round('body_fat_pct', sample.value) }),
    ),
    ...samples.sleeps.map((sample) => ({
      ...reading(sample, { sleep_minutes: asleep(sample) }),
      // It belongs to the day of waking.
      measuredAt: sample.endDate ?? '',
    })),
    ...samples.steps.map(({ day, count }) => ({
      // The same id all day: the next sync replaces the number.
      externalId: `steps-${day}`,
      measuredAt: timeOfDay(day, now).toISOString(),
      device: null,
      values: { steps: round('steps', count) },
    })),
  ]
    .filter(
      (item) => measurementBatchSchema.safeParse({ readings: [item] }).success,
    )
    .sort((a, b) => Date.parse(a.measuredAt) - Date.parse(b.measuredAt));
}

export function batches<T>(items: readonly T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
}

function reading(sample: PhoneSample, values: MeasurementValues): BatchReading {
  return {
    externalId: sample.platformId ?? '',
    measuredAt: sample.startDate,
    device: deviceName(sample),
    values,
  };
}

const dayAfter = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);

function asleep({ value, stages = [] }: PhoneSample): number {
  const awake = stages
    .filter(({ stage }) => stage === 'awake')
    .reduce((sum, { durationMinutes }) => sum + durationMinutes, 0);
  return round('sleep_minutes', value - awake);
}

/** Null shows as "Health Connect"; a package name would tell nothing. */
function deviceName({ sourceId, sourceName }: PhoneSample): string | null {
  const app = APP_NAMES[sourceId ?? ''];
  if (app) return app;
  return sourceName && sourceName !== sourceId
    ? sourceName.slice(0, 100)
    : null;
}

function pulseOf(
  pressure: PhoneSample,
  pulses: readonly PhoneSample[],
): number | undefined {
  const at = Date.parse(pressure.startDate);
  const distance = (sample: PhoneSample) =>
    Math.abs(Date.parse(sample.startDate) - at);
  const { min, max } = METRIC_LIMITS.heart_rate;
  const nearest = pulses
    .filter(
      (sample) =>
        sample.sourceId === pressure.sourceId &&
        distance(sample) <= PULSE_WINDOW_MS &&
        sample.value >= min &&
        sample.value <= max,
    )
    .sort((a, b) => distance(a) - distance(b))[0];
  return nearest && round('heart_rate', nearest.value);
}

function round(metric: MeasurementMetric, value: number): number {
  const factor = 10 ** METRIC_LIMITS[metric].decimals;
  return Math.round(value * factor) / factor;
}
