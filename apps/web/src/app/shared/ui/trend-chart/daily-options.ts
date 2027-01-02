import type { EChartsCoreOption } from 'echarts/core';
import { formatDay } from '../format/when.pipe';
import type { SeriesColors } from './series-options';

export interface DailyBar {
  /** YYYY-MM-DD */
  day: string;
  /** Null when nothing is known about the day: that is not a zero. */
  value: number | null;
  average: number | null;
  /** The day is not over, the number still grows. */
  open: boolean;
}

export interface DailyTexts {
  daily: string;
  average: string;
  /** Written after the value of a day that is not over. */
  soFar: string;
  /** In the tooltip: "7 ó 20 p", "8404 lépés". */
  value: (value: number) => string;
  /** Above a bar: "7:20", "8404". */
  label: (value: number) => string;
  /** On the value axis. */
  tick: (value: number) => string;
}

/** Above each bar there is room for its value up to a week. */
const LABELLED_DAYS = 7;

/** From zero to a round number above the highest bar. */
export function dailyAxis(
  values: readonly number[],
  steps: readonly number[],
): { min: number; max: number; interval: number } {
  const highest = Math.max(1, ...values);
  const interval =
    steps.find((step) => highest / step <= 5) ?? steps.at(-1) ?? highest;
  return { min: 0, max: Math.ceil(highest / interval) * interval, interval };
}

/** One bar a day, with the average of seven days as a line. */
export function dailyOptions(
  bars: readonly DailyBar[],
  config: { color: string; steps: readonly number[]; texts: DailyTexts },
  colors: SeriesColors,
  locale: string,
  now: Date,
): EChartsCoreOption {
  const { color, texts } = config;
  const few = bars.length <= LABELLED_DAYS;
  const text = { color: colors.ink3, fontSize: 12, fontFamily: colors.font };
  const line = { color: colors.line };
  const weekday = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'hu-HU', {
    weekday: 'short',
  });
  const noon = (day: string) => `${day}T12:00:00`;
  const name = (day: string, index: number) =>
    few && index < bars.length - 1
      ? weekday.format(new Date(noon(day)))
      : formatDay(noon(day), locale, now);
  const last = bars.length - 1;
  const shown = new Set([0, 1, 2].map((i) => Math.round((last * i) / 2)));

  return {
    animation: false,
    grid: { left: 4, right: 8, top: 24, bottom: 4, containLabel: true },
    xAxis: {
      type: 'category',
      data: bars.map(({ day }) => day),
      axisLine: { lineStyle: line },
      axisTick: { show: false },
      axisLabel: {
        ...text,
        formatter: (day: string, index: number) => name(day, index),
        interval: few ? 0 : (index: number) => shown.has(index),
        ...(!few && { alignMinLabel: 'left', alignMaxLabel: 'right' }),
      },
    },
    yAxis: {
      type: 'value',
      ...dailyAxis(
        bars.flatMap(({ value }) => value ?? []),
        config.steps,
      ),
      axisLabel: { ...text, formatter: texts.tick },
      splitLine: { lineStyle: line },
    },
    tooltip: {
      trigger: 'axis',
      confine: true,
      backgroundColor: colors.surface,
      borderColor: colors.line,
      textStyle: { color: colors.ink, fontFamily: colors.font, fontSize: 14 },
      axisPointer: { type: 'line', lineStyle: { color: colors.ink3 } },
      formatter: ([item]: { dataIndex: number }[]) => {
        const box = document.createElement('div');
        const bar = item && bars[item.dataIndex];
        if (!bar) return box;
        box.append(formatDay(noon(bar.day), locale, now));
        const row = (label: string, value: string) => {
          const element = document.createElement('div');
          const bold = document.createElement('b');
          bold.textContent = value;
          element.append(`${label}: `, bold);
          box.append(element);
        };
        row(
          texts.daily,
          bar.value === null
            ? '–'
            : `${texts.value(bar.value)}${bar.open ? ` ${texts.soFar}` : ''}`,
        );
        if (!few && bar.average !== null) {
          row(texts.average, texts.value(bar.average));
        }
        return box;
      },
    },
    series: [
      {
        type: 'bar',
        name: texts.daily,
        barWidth: '66%',
        barMaxWidth: 44,
        data: bars.map(({ value, open }) => ({
          value,
          itemStyle: {
            color,
            borderRadius: [4, 4, 0, 0],
            opacity: few ? 1 : 0.4,
            ...(open && {
              color: colors.surface,
              borderColor: color,
              borderType: 'dashed',
              borderWidth: 1.5,
              opacity: 1,
            }),
          },
        })),
        label: {
          show: few,
          position: 'top',
          formatter: ({ dataIndex }: { dataIndex: number }) => {
            const value = bars[dataIndex]?.value;
            return value === null || value === undefined
              ? ''
              : texts.label(value);
          },
          color: colors.ink,
          fontFamily: colors.font,
          fontWeight: 700,
          fontSize: 12,
        },
      },
      ...(few
        ? []
        : [
            {
              type: 'line',
              name: texts.average,
              symbol: 'none',
              connectNulls: true,
              lineStyle: { color, width: 2.25 },
              data: bars.map(({ average }) => average),
            },
          ]),
    ],
  };
}
