import {
  type MeasurementMetric,
  type MeasurementValues,
  METRIC_LIMITS,
} from '@consilium/shared';

export const formKinds = ['blood_pressure', 'weight', 'pulse'] as const;
export type FormKind = (typeof formKinds)[number];

export interface FormField {
  metric: MeasurementMetric;
  optional: boolean;
}

export const FORM_FIELDS: Record<FormKind, readonly FormField[]> = {
  blood_pressure: [
    { metric: 'bp_systolic', optional: false },
    { metric: 'bp_diastolic', optional: false },
    { metric: 'heart_rate', optional: true },
  ],
  weight: [
    { metric: 'weight_kg', optional: false },
    { metric: 'body_fat_pct', optional: true },
  ],
  pulse: [{ metric: 'heart_rate', optional: false }],
};

export type FieldError = 'required' | 'range' | 'swapped';
export type FieldErrors = Partial<Record<MeasurementMetric, FieldError>>;

/** Reads what was typed; "63,1" and "63.1" are the same. */
export function readForm(
  fields: readonly FormField[],
  typed: Partial<Record<MeasurementMetric, string>>,
): { values: MeasurementValues; errors: FieldErrors } {
  const values: MeasurementValues = {};
  const errors: FieldErrors = {};
  for (const { metric, optional } of fields) {
    const text = (typed[metric] ?? '').trim().replace(',', '.');
    if (text === '') {
      if (!optional) errors[metric] = 'required';
      continue;
    }
    const value = Number(text);
    const { min, max } = METRIC_LIMITS[metric];
    if (!(value >= min && value <= max)) errors[metric] = 'range';
    else if (
      metric === 'bp_diastolic' &&
      values.bp_systolic !== undefined &&
      value >= values.bp_systolic
    ) {
      errors[metric] = 'swapped';
    } else values[metric] = value;
  }
  return { values, errors };
}

/** For <input type="datetime-local">, on the clock of the user. */
export function localDateTime(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`;
}
