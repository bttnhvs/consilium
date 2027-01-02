import {
  isDailyKind,
  isHigherPressure,
  KIND_METRIC,
  type MeasurementKind,
  type MeasurementMetric,
  type MeasurementsDto,
  type MeasurementValues,
} from '@consilium/shared';
import { formatNumber } from '../../shared/ui/format/hu-date.pipe';
import type { DailyBar } from '../../shared/ui/trend-chart/daily-options';
import type { Series } from '../../shared/ui/trend-chart/series-options';
import { addDays } from '../../core/dates';

export interface KindView {
  color: string;
  /** Smallest height of the value axis, so noise looks like noise. */
  minSpan: number;
  decimals: number;
}

export const KIND_VIEW: Record<MeasurementKind, KindView> = {
  weight: { color: '--hh-accent', minSpan: 3, decimals: 1 },
  body_fat: { color: '--hh-sp-diet', minSpan: 3, decimals: 1 },
  blood_pressure: { color: '--hh-sp-cardio', minSpan: 40, decimals: 0 },
  pulse: { color: '--hh-sp-cardio', minSpan: 20, decimals: 0 },
  sleep: { color: '--hh-sp-hand', minSpan: 0, decimals: 0 },
  steps: { color: '--hh-sp-physio', minSpan: 0, decimals: 0 },
};

/** Upper edge of the optimal range (ESH 2023); to be confirmed. */
export const PRESSURE_REFERENCES = [120, 80] as const;

/** Fewer readings than this have no weekly average worth drawing. */
const MIN_FOR_AVERAGE = 8;

/** Key of the unit after the number; sleep has its units inside the text. */
export const unitKey = (kind: MeasurementKind): string | null =>
  kind === 'sleep' ? null : `measurements.unit.${KIND_METRIC[kind]}`;

/** 440 minutes: "7" "ó" "20" "p", or "7" "h" "20" "m". */
export function durationParts(
  minutes: number,
  locale: string,
): { value: string; unit: string }[] {
  const part = (value: number, unit: 'hour' | 'minute') => {
    const parts = new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'hu-HU', {
      style: 'unit',
      unit,
      unitDisplay: 'narrow',
    }).formatToParts(value);
    return {
      value: String(value),
      unit: parts.find(({ type }) => type === 'unit')?.value ?? '',
    };
  };
  const hours = Math.floor(minutes / 60);
  const rest = part(minutes % 60, 'minute');
  return hours ? [part(hours, 'hour'), rest] : [rest];
}

/** "63,1", "117/75" or "7 ó 20 p"; an en dash when the kind has no number. */
export function mainText(
  kind: MeasurementKind,
  values: MeasurementValues,
  locale: string,
): string {
  if (kind === 'sleep' && values.sleep_minutes !== undefined) {
    return durationParts(values.sleep_minutes, locale)
      .map(({ value, unit }) => `${value}\u00a0${unit}`)
      .join(' ');
  }
  const { decimals } = KIND_VIEW[kind];
  const number = (value: number | undefined) =>
    value === undefined
      ? '–'
      : new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'hu-HU', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        }).format(value);
  return kind === 'blood_pressure'
    ? `${number(values.bp_systolic)}/${number(values.bp_diastolic)}`
    : number(values[KIND_METRIC[kind]]);
}

/** "−0,8" with a real minus sign, "+0,3", "0". */
export function changeText(change: number, locale: string): string {
  const text = formatNumber(Math.abs(change), locale, 1);
  return change === 0 ? text : `${change < 0 ? '−' : '+'}${text}`;
}

/** What the chart draws; `name` is an i18n key under measurements.series. */
export function chartSeries(data: MeasurementsDto): Series[] {
  const oldestFirst = [...data.readings].reverse();
  const line = (
    name: string,
    metric: MeasurementMetric,
    color: string,
    dots = false,
  ): Series => ({
    name,
    color,
    dots,
    points: oldestFirst.flatMap(({ measuredAt: at, values }) => {
      const value = values[metric];
      return value === undefined ? [] : [{ at, value }];
    }),
  });
  const { color } = KIND_VIEW[data.kind];
  if (data.kind === 'blood_pressure') {
    return [
      line('systolic', 'bp_systolic', color),
      line('diastolic', 'bp_diastolic', '--hh-sp-pharm'),
    ];
  }
  const metric = KIND_METRIC[data.kind];
  if (data.kind === 'pulse' || oldestFirst.length < MIN_FOR_AVERAGE) {
    return [line(data.kind, metric, color)];
  }
  return [
    line('reading', metric, color, true),
    { name: 'weekly', color, points: data.weekly },
  ];
}

/** One bar a day; the days without data are left empty. */
export function dailyBars(data: MeasurementsDto, today: string): DailyBar[] {
  if (!isDailyKind(data.kind)) return [];
  const known = new Map(data.daily.map((item) => [item.day, item]));
  return Array.from({ length: data.days }, (_, i) => {
    const day = addDays(today, i + 1 - data.days);
    const item = known.get(day);
    return {
      day,
      value: item?.value ?? null,
      average: item?.average ?? null,
      open: data.kind === 'steps' && day === today,
    };
  });
}

export const isHigher = (kind: MeasurementKind, values: MeasurementValues) =>
  kind === 'blood_pressure' && isHigherPressure(values);
