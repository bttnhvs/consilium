import type { EChartsCoreOption } from 'echarts/core';
import { formatDate, formatNumber } from '../format/hu-date.pipe';

export interface TrendPoint {
  /** YYYY-MM-DD */
  date: string;
  value: number;
  /** Outside its own reference range: amber and named in the legend. */
  outside: boolean;
}

export interface TrendRange {
  low: number | null;
  high: number | null;
  label: string;
}

/** Token colours, read from the CSS variables at runtime. */
export interface TrendColors {
  series: string;
  warn: string;
  band: string;
  accent: string;
  ink: string;
  ink3: string;
  line: string;
  surface: string;
  font: string;
}

/** More points than this: only the last one is labelled. */
const LABELLED_POINTS = 6;
const DAY = 86_400_000;

const time = (date: string) => Date.parse(`${date}T12:00:00Z`);

/** Round axis limits around the values and the range. */
export function valueAxis(
  values: readonly number[],
  range: TrendRange | null,
): { min: number; max: number; interval: number } {
  const all = [...values, range?.low, range?.high].filter((v) => v != null);
  let min = Math.min(...all);
  let max = Math.max(...all);
  const span = max - min || Math.abs(max) || 1;
  // "< 3.4" means anything from zero up is in range.
  const fromZero = range !== null && range.low === null && min >= 0;
  min = fromZero
    ? 0
    : min >= 0
      ? Math.max(0, min - span * 0.1)
      : min - span * 0.1;
  max += span * 0.12;
  const raw = (max - min) / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  const lead = raw / power;
  const interval = (lead < 1.5 ? 1 : lead < 3 ? 2 : lead < 7 ? 5 : 10) * power;
  const round = (n: number) => Number(n.toPrecision(12));
  return {
    min: round(Math.floor(min / interval) * interval),
    max: round(Math.ceil(max / interval) * interval),
    interval: round(interval),
  };
}

/** One line over time against its reference range. */
export function trendOptions(
  points: readonly TrendPoint[],
  range: TrendRange | null,
  unit: string,
  colors: TrendColors,
  locale: string,
): EChartsCoreOption {
  const axis = valueAxis(
    points.map((p) => p.value),
    range,
  );
  const times = points.map((p) => time(p.date));
  const first = Math.min(...times);
  const last = Math.max(...times);
  const pad = Math.max((last - first) * 0.1, 30 * DAY);
  const bandMiddle = ((range?.low ?? axis.min) + (range?.high ?? axis.max)) / 2;
  const mean = points.reduce((sum, p) => sum + p.value, 0) / points.length;
  const labelAtTop = mean < bandMiddle;
  const text = { color: colors.ink3, fontSize: 12, fontFamily: colors.font };
  const day = (ms: number) =>
    formatDate(new Date(ms).toISOString(), locale, 'short');
  const label = (value: number) => formatNumber(value, locale);
  const edge = { color: colors.accent, type: 'dashed', width: 1, opacity: 0.7 };

  return {
    animation: false,
    grid: { left: 8, right: 16, top: 16, bottom: 4, containLabel: true },
    xAxis: {
      type: 'time',
      min: first - pad,
      max: last + pad,
      axisLine: { lineStyle: { color: colors.line } },
      axisTick: { show: false },
      splitLine: { show: false },
      axisLabel: {
        ...text,
        customValues: [...new Set(times)],
        formatter: day,
        hideOverlap: true,
      },
    },
    yAxis: {
      type: 'value',
      ...axis,
      axisLabel: { ...text, formatter: label },
      splitLine: { lineStyle: { color: colors.line } },
    },
    tooltip: {
      trigger: 'axis',
      confine: true,
      backgroundColor: colors.surface,
      borderColor: colors.line,
      textStyle: { color: colors.ink, fontFamily: colors.font, fontSize: 14 },
      axisPointer: { lineStyle: { color: colors.ink3 } },
      // An element, not HTML text: the unit comes from a document.
      formatter: (items: { dataIndex: number }[]) => {
        const box = document.createElement('div');
        for (const { dataIndex } of items) {
          const point = points[dataIndex];
          if (!point) continue;
          const row = document.createElement('div');
          const value = document.createElement('b');
          value.textContent = `${label(point.value)} ${unit}`.trim();
          row.append(value, ` ${formatDate(point.date, locale, 'short')}`);
          box.append(row);
        }
        return box;
      },
    },
    series: [
      {
        type: 'line',
        lineStyle: { color: colors.series, width: 2.25 },
        labelLayout: { hideOverlap: true },
        data: points.map((point, i) => {
          const isLast = i === points.length - 1;
          return {
            value: [time(point.date), point.value],
            symbol: 'circle',
            symbolSize: isLast ? 14 : 11,
            itemStyle: {
              color: point.outside ? colors.warn : colors.series,
              borderColor: colors.surface,
              borderWidth: 2,
            },
            label: {
              show: isLast || points.length <= LABELLED_POINTS,
              position: 'top',
              formatter: label(point.value),
              color: colors.ink,
              fontFamily: colors.font,
              fontWeight: isLast ? 700 : 400,
              fontSize: 13,
              textBorderColor: colors.surface,
              textBorderWidth: 3,
            },
          };
        }),
        ...(range && {
          markArea: {
            silent: true,
            itemStyle: { color: colors.band },
            label: {
              // At the edge of the band the values are farther from.
              position: labelAtTop ? 'insideTopLeft' : 'insideBottomLeft',
              color: colors.accent,
              fontFamily: colors.font,
              fontWeight: 600,
              fontSize: 12,
            },
            data: [
              [
                { name: range.label, yAxis: range.low ?? axis.min },
                { yAxis: range.high ?? axis.max },
              ],
            ],
          },
          markLine: {
            silent: true,
            symbol: 'none',
            label: { show: false },
            lineStyle: edge,
            data: [range.low, range.high]
              .filter((limit) => limit !== null)
              .map((limit) => ({ yAxis: limit })),
          },
        }),
      },
    ],
  };
}
