import {
  measurementMetrics,
  type MeasurementValues,
  METRIC_LIMITS,
  type ReadingDto,
} from '@consilium/shared';
import type { MeasurementRow } from '../../db/schema';

/** What every source (by hand, CSV, Health Connect) hands over to be saved. */
export interface NewReading {
  /** Identifies the reading within its source; saving it twice is harmless. */
  externalId: string;
  measuredAt: Date;
  device: string | null;
  values: MeasurementValues;
}

/** Devices report 63.0999; the app keeps what their display shows. */
export function roundValues(values: MeasurementValues): MeasurementValues {
  const rounded: MeasurementValues = {};
  for (const metric of measurementMetrics) {
    const value = values[metric];
    if (value !== undefined) {
      rounded[metric] = Number(value.toFixed(METRIC_LIMITS[metric].decimals));
    }
  }
  return rounded;
}

type ReadingRow = Pick<
  MeasurementRow,
  'id' | 'metric' | 'value' | 'measuredAt' | 'source' | 'device' | 'externalId'
>;

/** Puts the rows of a reading together again. Newest first. */
export function toReadings(rows: readonly ReadingRow[]): ReadingDto[] {
  const readings = new Map<string, ReadingDto>();
  for (const row of rows) {
    if (row.value === null) continue;
    const key = `${row.source}|${row.externalId}`;
    const reading = readings.get(key) ?? {
      id: row.id,
      measuredAt: row.measuredAt.toISOString(),
      source: row.source,
      device: row.device,
      values: {},
    };
    reading.values[row.metric] = row.value;
    // The same id whichever row comes first.
    if (row.id < reading.id) reading.id = row.id;
    readings.set(key, reading);
  }
  return [...readings.values()].sort(
    (a, b) =>
      b.measuredAt.localeCompare(a.measuredAt) || a.id.localeCompare(b.id),
  );
}

/** One key per value: same number, same minute, whatever the source. */
export function valueKeys(at: Date, values: MeasurementValues): string[] {
  const minute = Math.floor(at.getTime() / 60_000);
  return measurementMetrics.flatMap((metric) =>
    values[metric] === undefined
      ? []
      : [`${metric}|${minute}|${values[metric]}`],
  );
}
