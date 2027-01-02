import {
  type MeasurementMetric,
  type MeasurementValues,
  METRIC_LIMITS,
} from '@consilium/shared';
import { localToday } from '../../../core/dates';

export const formKinds = [
  'blood_pressure',
  'weight',
  'pulse',
  'sleep',
  'steps',
] as const;
export type FormKind = (typeof formKinds)[number];

/** Sleep is typed as hours and minutes, and stored as minutes. */
export type FieldName = MeasurementMetric | 'sleep_hours' | 'sleep_rest';

export interface FormField {
  name: FieldName;
  optional: boolean;
  /** Two of these share a row. */
  half?: boolean;
  /** The label says what to type; no unit after it. */
  plain?: boolean;
}

export const FORM_FIELDS: Record<FormKind, readonly FormField[]> = {
  blood_pressure: [
    { name: 'bp_systolic', optional: false, half: true },
    { name: 'bp_diastolic', optional: false, half: true },
    { name: 'heart_rate', optional: true },
  ],
  weight: [
    { name: 'weight_kg', optional: false },
    { name: 'body_fat_pct', optional: true },
  ],
  pulse: [{ name: 'heart_rate', optional: false }],
  sleep: [
    { name: 'sleep_hours', optional: false, half: true, plain: true },
    { name: 'sleep_rest', optional: true, half: true, plain: true },
  ],
  steps: [{ name: 'steps', optional: false, plain: true }],
};

export const fieldLimits = (name: FieldName): { min: number; max: number } =>
  name === 'sleep_hours'
    ? { min: 0, max: 23 }
    : name === 'sleep_rest'
      ? { min: 0, max: 59 }
      : METRIC_LIMITS[name];

/** Whole numbers only: "7,5" hours would be read as something else. */
const WHOLE: readonly FieldName[] = ['sleep_hours', 'sleep_rest', 'steps'];

export type FieldError = 'required' | 'range' | 'swapped';
export type FieldErrors = Partial<Record<FieldName, FieldError>>;
export type Typed = Partial<Record<FieldName, string>>;

/** Reads what was typed; "63,1" and "63.1" are the same. */
export function readForm(
  fields: readonly FormField[],
  typed: Typed,
): { values: MeasurementValues; errors: FieldErrors } {
  const values: MeasurementValues = {};
  const errors: FieldErrors = {};
  let sleep = 0;
  for (const { name, optional } of fields) {
    const text = (typed[name] ?? '').trim().replace(',', '.');
    if (text === '') {
      if (!optional) errors[name] = 'required';
      continue;
    }
    const value = Number(text);
    const { min, max } = fieldLimits(name);
    if (
      !(value >= min && value <= max) ||
      (WHOLE.includes(name) && !Number.isInteger(value))
    ) {
      errors[name] = 'range';
    } else if (
      name === 'bp_diastolic' &&
      values.bp_systolic !== undefined &&
      value >= values.bp_systolic
    ) {
      errors[name] = 'swapped';
    } else if (name === 'sleep_hours') sleep += value * 60;
    else if (name === 'sleep_rest') sleep += value;
    else values[name] = value;
  }
  if (sleep > 0) values.sleep_minutes = sleep;
  else if (
    fields.some(({ name }) => name === 'sleep_hours') &&
    Object.keys(errors).length === 0
  ) {
    errors.sleep_hours = 'required';
  }
  return { values, errors };
}

/** A total belongs to a day: stored at noon, or now when it is earlier. */
export function timeOfDay(day: string, now: Date): Date {
  const noon = new Date(`${day}T12:00:00`);
  const isToday = localToday(now) === day;
  return isToday && noon > now ? now : noon;
}

/** For <input type="datetime-local">, on the clock of the user. */
export function localDateTime(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`;
}
