import * as z from 'zod/mini';

/** One stored number. A reading of the monitor is up to three of these. */
export const measurementMetrics = [
  'weight_kg',
  'body_fat_pct',
  'bp_systolic',
  'bp_diastolic',
  'heart_rate',
  'sleep_minutes',
  'steps',
] as const;
export type MeasurementMetric = (typeof measurementMetrics)[number];

/** What the user looks at: one chart each. */
export const measurementKinds = [
  'weight',
  'body_fat',
  'blood_pressure',
  'pulse',
  'sleep',
  'steps',
] as const;
export const measurementKindSchema = z.enum(measurementKinds);
export type MeasurementKind = z.infer<typeof measurementKindSchema>;

/** Looked at as the total of a day, not as single readings. */
export const dailyKinds = ['sleep', 'steps'] as const;
export type DailyKind = (typeof dailyKinds)[number];
export const isDailyKind = (kind: MeasurementKind): kind is DailyKind =>
  (dailyKinds as readonly MeasurementKind[]).includes(kind);

/** The metric that makes a reading belong to a kind. */
export const KIND_METRIC: Record<MeasurementKind, MeasurementMetric> = {
  weight: 'weight_kg',
  body_fat: 'body_fat_pct',
  blood_pressure: 'bp_systolic',
  pulse: 'heart_rate',
  sleep: 'sleep_minutes',
  steps: 'steps',
};

export const METRIC_UNITS: Record<MeasurementMetric, string> = {
  weight_kg: 'kg',
  body_fat_pct: '%',
  bp_systolic: 'mmHg',
  bp_diastolic: 'mmHg',
  heart_rate: '1/min',
  sleep_minutes: 'min',
  steps: '1',
};

/** What a home device can show; anything else is a typing or reading error. */
export const METRIC_LIMITS: Record<
  MeasurementMetric,
  { min: number; max: number; decimals: number }
> = {
  weight_kg: { min: 20, max: 300, decimals: 1 },
  body_fat_pct: { min: 3, max: 70, decimals: 1 },
  bp_systolic: { min: 60, max: 260, decimals: 0 },
  bp_diastolic: { min: 30, max: 160, decimals: 0 },
  heart_rate: { min: 30, max: 220, decimals: 0 },
  sleep_minutes: { min: 1, max: 1440, decimals: 0 },
  steps: { min: 1, max: 100_000, decimals: 0 },
};

export const measurementSources = [
  'manual',
  'import',
  'health_connect',
] as const;
export type MeasurementSource = (typeof measurementSources)[number];

export type MeasurementValues = Partial<Record<MeasurementMetric, number>>;

export type ValuesProblem =
  'empty' | 'out_of_range' | 'incomplete_pressure' | 'swapped_pressure';

/** The first thing wrong with the values of a reading; null when none. */
export function valuesProblem(values: MeasurementValues): ValuesProblem | null {
  const given = measurementMetrics.filter((m) => values[m] !== undefined);
  if (given.length === 0) return 'empty';
  const outside = given.some((metric) => {
    const { min, max } = METRIC_LIMITS[metric];
    const value = values[metric] ?? NaN;
    return !(value >= min && value <= max);
  });
  if (outside) return 'out_of_range';
  const { bp_systolic: systolic, bp_diastolic: diastolic } = values;
  if (systolic === undefined && diastolic === undefined) return null;
  if (systolic === undefined || diastolic === undefined) {
    return 'incomplete_pressure';
  }
  return diastolic >= systolic ? 'swapped_pressure' : null;
}

/**
 * At or above this the app shows a fixed notice: grade 3 in the 2023 ESH
 * guidelines, table 1 (sources in docs/ux/05-screens.md, screen 5).
 */
export function isVeryHighPressure(values: MeasurementValues): boolean {
  return (values.bp_systolic ?? 0) >= 180 || (values.bp_diastolic ?? 0) >= 110;
}

/** Tagged "Magasabb" in the list: "high-normal" or above (ESH 2023). */
export function isHigherPressure(values: MeasurementValues): boolean {
  return (values.bp_systolic ?? 0) >= 130 || (values.bp_diastolic ?? 0) >= 85;
}

/** Clocks of phones and servers differ a little. */
const CLOCK_SKEW_MS = 5 * 60_000;

const measuredAtSchema = z.iso
  .datetime({ offset: true })
  .check(
    z.refine(
      (at) =>
        Date.parse(at) <= Date.now() + CLOCK_SKEW_MS && at >= '1990-01-01',
    ),
  );

const valuesSchema = z
  .strictObject({
    weight_kg: z.optional(z.number()),
    body_fat_pct: z.optional(z.number()),
    bp_systolic: z.optional(z.number()),
    bp_diastolic: z.optional(z.number()),
    heart_rate: z.optional(z.number()),
    sleep_minutes: z.optional(z.number()),
    steps: z.optional(z.number()),
  })
  .check(z.refine((values) => valuesProblem(values) === null));

/** POST /measurements: one reading, entered by hand. */
export const readingInputSchema = z.object({
  measuredAt: measuredAtSchema,
  values: valuesSchema,
});
export type ReadingInput = z.infer<typeof readingInputSchema>;

export interface ReadingDto {
  id: string;
  measuredAt: string;
  source: MeasurementSource;
  /** The app or device it came from, when known. */
  device: string | null;
  values: MeasurementValues;
}

export const measurementPeriods = [7, 30, 90] as const;
export type MeasurementPeriod = (typeof measurementPeriods)[number];

/** GET /measurements?kind=&days= */
export const measurementsQuerySchema = z.object({
  kind: measurementKindSchema,
  days: z.pipe(
    z.coerce.number(),
    z.literal([...measurementPeriods] as [7, 30, 90]),
  ),
});
export type MeasurementsQuery = z.infer<typeof measurementsQuerySchema>;

/** Calculated by the server, never by a model. */
export interface MeasurementStats {
  count: number;
  average: MeasurementValues;
  /** For blood pressure: the reading with the lowest / highest systolic. */
  lowest: MeasurementValues;
  highest: MeasurementValues;
}

/** GET /measurements/series?kind=&from=&to=: what an answer was based on. */
export const measurementSeriesQuerySchema = z.object({
  kind: measurementKindSchema,
  from: z.iso.datetime(),
  to: z.iso.datetime(),
});
export type MeasurementSeriesQuery = z.infer<
  typeof measurementSeriesQuerySchema
>;

/** Readings of a period that were stored by its end, without deleted ones. */
export interface MeasurementSeriesDto {
  /** Newest first. */
  readings: ReadingDto[];
  stats: MeasurementStats | null;
}

/** The total of a calendar day, which is the one in Hungary. */
export interface DailyTotalDto {
  /** YYYY-MM-DD; sleep belongs to the day of waking. */
  day: string;
  value: number;
  /** Of the seven days up to this one; null for a day that is not over. */
  average: number | null;
}

export interface MeasurementsDto {
  kind: MeasurementKind;
  days: number;
  /** Newest first. */
  readings: ReadingDto[];
  /** Average of the seven days before each reading, oldest first. */
  weekly: { at: string; value: number }[];
  /** Sleep and steps: one per day with data, oldest first. */
  daily: DailyTotalDto[];
  stats: MeasurementStats | null;
  /** False when nothing is stored of any kind. */
  hasAny: boolean;
  lastSyncAt: string | null;
  /** The newest synced pressure of the last day, when it is very high. */
  veryHigh: ReadingDto | null;
}

/** GET /measurements/overview: a card for each kind that has a reading. */
export interface MeasurementCardDto {
  kind: MeasurementKind;
  latest: ReadingDto;
  /** Of the last 30 days, null when the latest is older. */
  stats: MeasurementStats | null;
  /** Latest minus the first one within 30 days. */
  change: number | null;
  /** Main value of each reading (or whole day) in 30 days, oldest first. */
  points: number[];
}
export interface MeasurementsOverviewDto {
  cards: MeasurementCardDto[];
}

// ---------------------------------------------------------------------------
// CSV import
// ---------------------------------------------------------------------------

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
/** Three readings a day for 18 years. */
export const MAX_IMPORT_LINES = 20_000;

export const importRoles = [
  'when',
  'time',
  'bp_systolic',
  'bp_diastolic',
  'heart_rate',
  'weight_kg',
  'body_fat_pct',
  'skip',
] as const;
export type ImportRole = (typeof importRoles)[number];
export const dateOrders = ['dmy', 'mdy'] as const;
export type DateOrder = (typeof dateOrders)[number];

/** Sent with the file as a JSON field called `options`. */
export const importOptionsSchema = z.object({
  /** Times in the file are local; the browser knows where. */
  timeZone: z.string().check(
    z.maxLength(60),
    z.refine((zone) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: zone });
        return true;
      } catch {
        return false;
      }
    }),
  ),
  /** One per column; left out, the columns are recognised by name. */
  roles: z.optional(z.array(z.enum(importRoles)).check(z.maxLength(100))),
  dateOrder: z.optional(z.enum(dateOrders)),
});
export type ImportOptions = z.infer<typeof importOptionsSchema>;

export const importProblems = [
  'missing_date',
  'unknown_date',
  'future',
  'no_value',
  'out_of_range',
  'incomplete_pressure',
  'swapped_pressure',
] as const;
export type ImportProblem = (typeof importProblems)[number];

/** POST /measurements/import/preview. Nothing is stored. */
export interface ImportPreviewDto {
  columns: { name: string; role: ImportRole }[];
  /** 03/04 can be read both ways: the user has to say which. */
  dateOrderNeeded: boolean;
  dateOrder: DateOrder | null;
  fresh: number;
  /** Already stored, or twice in the file. */
  known: number;
  problems: { line: number; reason: ImportProblem }[];
  problemCount: number;
  sample: { measuredAt: string; values: MeasurementValues }[];
}

/** POST /measurements/import */
export interface ImportResultDto {
  imported: number;
}

// ---------------------------------------------------------------------------
// Phone sync and devices
// ---------------------------------------------------------------------------

export const MAX_BATCH_READINGS = 200;

/** POST /measurements/batch: what the Android app read from Health Connect. */
export const measurementBatchSchema = z.object({
  /**
   * The user just connected this phone. Without it a batch is only taken
   * while a connection exists, so a sync cannot undo a disconnect.
   */
  connect: z.optional(z.boolean()),
  readings: z
    .array(
      z.object({
        /** Id of the Health Connect record. */
        externalId: z.string().check(z.minLength(1), z.maxLength(200)),
        measuredAt: measuredAtSchema,
        device: z.nullable(z.string().check(z.maxLength(100))),
        values: valuesSchema,
      }),
    )
    .check(z.maxLength(MAX_BATCH_READINGS)),
});
export type MeasurementBatch = z.infer<typeof measurementBatchSchema>;
export type BatchReading = MeasurementBatch['readings'][number];
export interface BatchResultDto {
  added: number;
}

/** GET /devices */
export interface DevicesDto {
  phone: {
    id: string;
    lastSyncAt: string;
    /** The newest synced reading of each kind. */
    latest: {
      kind: MeasurementKind;
      device: string | null;
      measuredAt: string;
    }[];
  } | null;
  imports: {
    id: string;
    fileName: string;
    count: number;
    createdAt: string;
  }[];
}
