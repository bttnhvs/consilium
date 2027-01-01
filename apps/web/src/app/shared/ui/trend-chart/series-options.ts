import { currentTime } from '../../../core/dates';
import type { EChartsCoreOption } from 'echarts/core';
import { formatNumber } from '../format/hu-date.pipe';
import { formatWhen } from '../format/when.pipe';

export interface Series {
  name: string;
  color: string;
  points: readonly { at: string; value: number }[];
  /** Faint dots without a line, behind an average. */
  dots?: boolean;
}

export interface SeriesColors {
  ink: string;
  ink3: string;
  line: string;
  surface: string;
  font: string;
}

/**
 * Round limits around the values, at least `minSpan` apart so that a change
 * of 0.2 kg does not look like a cliff.
 */
export function seriesAxis(
  values: readonly number[],
  minSpan: number,
): { min: number; max: number; interval: number } {
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (max - min < minSpan) {
    const middle = (max + min) / 2;
    min = middle - minSpan / 2;
    max = middle + minSpan / 2;
  }
  const raw = ((max - min) * 1.16) / 4;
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

/** Lines over time on one axis, with optional dashed reference lines. */
export function seriesOptions(
  series: readonly Series[],
  config: {
    unit: string;
    minSpan: number;
    references: readonly number[];
    from: number;
    to: number;
  },
  colors: SeriesColors,
  locale: string,
): EChartsCoreOption {
  const axis = seriesAxis(
    [
      ...series.flatMap((s) => s.points.map((p) => p.value)),
      ...config.references,
    ],
    config.minSpan,
  );
  const tag = locale === 'en' ? 'en-GB' : 'hu-HU';
  const text = { color: colors.ink3, fontSize: 12, fontFamily: colors.font };
  const number = (value: number) => formatNumber(value, locale);
  const day = new Intl.DateTimeFormat(tag, { month: 'short', day: 'numeric' });
  const line = { color: colors.line };

  return {
    animation: false,
    grid: { left: 8, right: 44, top: 16, bottom: 4, containLabel: true },
    xAxis: {
      type: 'time',
      min: config.from,
      max: config.to,
      axisLine: { lineStyle: line },
      axisTick: { show: false },
      splitLine: { show: false },
      splitNumber: 4,
      axisLabel: {
        ...text,
        formatter: (ms: number) => day.format(ms),
        hideOverlap: true,
      },
    },
    yAxis: {
      type: 'value',
      ...axis,
      axisLabel: { ...text, formatter: number },
      splitLine: { lineStyle: line },
    },
    tooltip: {
      trigger: 'axis',
      confine: true,
      backgroundColor: colors.surface,
      borderColor: colors.line,
      textStyle: { color: colors.ink, fontFamily: colors.font, fontSize: 14 },
      axisPointer: { lineStyle: { color: colors.ink3 } },
      formatter: (items: { seriesIndex: number; dataIndex: number }[]) => {
        const box = document.createElement('div');
        const at = items
          .map((i) => series[i.seriesIndex]?.points[i.dataIndex]?.at)
          .find((value) => value !== undefined);
        if (at) box.append(formatWhen(at, locale, currentTime()));
        for (const { seriesIndex, dataIndex } of items) {
          const own = series[seriesIndex];
          const point = own?.points[dataIndex];
          if (!own || !point) continue;
          const row = document.createElement('div');
          const value = document.createElement('b');
          value.textContent = `${number(point.value)} ${config.unit}`;
          row.append(`${own.name}: `, value);
          box.append(row);
        }
        return box;
      },
    },
    series: series.map((own, index) => ({
      type: 'line',
      name: own.name,
      lineStyle: { color: own.color, width: own.dots ? 0 : 2.25 },
      labelLayout: { hideOverlap: true, moveOverlap: 'shiftY' },
      data: own.points.map((point, i) => {
        const isLast = i === own.points.length - 1 && !own.dots;
        return {
          value: [Date.parse(point.at), point.value],
          symbol: 'circle',
          symbolSize: isLast ? 11 : own.dots ? 6 : 4,
          itemStyle: {
            color: own.color,
            opacity: own.dots ? 0.45 : 1,
            borderColor: colors.surface,
            borderWidth: isLast ? 2 : 0,
          },
          label: {
            show: isLast,
            position: 'right',
            formatter: number(point.value),
            color: colors.ink,
            fontFamily: colors.font,
            fontWeight: 700,
            fontSize: 13,
            textBorderColor: colors.surface,
            textBorderWidth: 3,
          },
        };
      }),
      ...(index === 0 &&
        config.references.length > 0 && {
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: colors.ink3, type: 'dashed', width: 1 },
            label: { ...text, position: 'insideStartTop', formatter: '{c}' },
            data: config.references.map((yAxis) => ({ yAxis })),
          },
        }),
    })),
  };
}
