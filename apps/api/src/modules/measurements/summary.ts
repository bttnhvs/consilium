import {
  KIND_METRIC,
  type MeasurementKind,
  type MeasurementMetric,
  type MeasurementStats,
  type MeasurementValues,
  METRIC_LIMITS,
  type ReadingDto,
} from '@consilium/shared';

export const DAY_MS = 86_400_000;

/** The numbers that belong to a kind, main one first. */
const KIND_METRICS: Record<MeasurementKind, readonly MeasurementMetric[]> = {
  weight: ['weight_kg'],
  body_fat: ['body_fat_pct'],
  blood_pressure: ['bp_systolic', 'bp_diastolic', 'heart_rate'],
  pulse: ['heart_rate'],
  sleep: ['sleep_minutes'],
  steps: ['steps'],
};

export const mean = (values: readonly number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

function round(metric: MeasurementMetric, value: number): number {
  return Number(value.toFixed(METRIC_LIMITS[metric].decimals));
}

/** Only the numbers of the kind: a pulse has no weight next to it. */
function only(kind: MeasurementKind, values: MeasurementValues) {
  return Object.fromEntries(
    KIND_METRICS[kind].flatMap((metric) =>
      values[metric] === undefined ? [] : [[metric, values[metric]]],
    ),
  ) as MeasurementValues;
}

export const mainValue = (kind: MeasurementKind, reading: ReadingDto) =>
  reading.values[KIND_METRIC[kind]] ?? NaN;

/** Average, lowest and highest. Used by the page and by the agents alike. */
export function summarize(
  kind: MeasurementKind,
  readings: readonly ReadingDto[],
): MeasurementStats | null {
  const [first] = readings;
  if (!first) return null;
  const average: MeasurementValues = {};
  for (const metric of KIND_METRICS[kind]) {
    const values = readings.flatMap((r) => r.values[metric] ?? []);
    if (values.length) average[metric] = round(metric, mean(values));
  }
  let lowest = first;
  let highest = first;
  for (const reading of readings) {
    if (mainValue(kind, reading) < mainValue(kind, lowest)) lowest = reading;
    if (mainValue(kind, reading) > mainValue(kind, highest)) highest = reading;
  }
  return {
    count: readings.length,
    average,
    lowest: only(kind, lowest.values),
    highest: only(kind, highest.values),
  };
}

/**
 * For each reading since `from`: the average of the seven days up to it.
 * `readings` must reach a week further back, or the line starts wrong.
 */
export function weeklyAverage(
  kind: MeasurementKind,
  readings: readonly ReadingDto[],
  from: Date,
): { at: string; value: number }[] {
  const points = readings
    .map((r) => ({
      at: r.measuredAt,
      time: Date.parse(r.measuredAt),
      value: mainValue(kind, r),
    }))
    .sort((a, b) => a.time - b.time);
  // One pass with a moving window: an import can hold thousands of points.
  const averages: { at: string; value: number }[] = [];
  let first = 0;
  let end = 0;
  let sum = 0;
  for (const { at, time } of points) {
    // Points of the same minute belong to each other's average.
    for (let p = points[end]; p && p.time <= time; p = points[++end]) {
      sum += p.value;
    }
    for (let p = points[first]; p && p.time <= time - 7 * DAY_MS;) {
      sum -= p.value;
      p = points[++first];
    }
    if (time >= from.getTime()) {
      averages.push({
        at,
        value: round(KIND_METRIC[kind], sum / (end - first)),
      });
    }
  }
  return averages;
}
