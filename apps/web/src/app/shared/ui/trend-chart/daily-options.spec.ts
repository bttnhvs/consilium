import { dailyAxis, type DailyBar, dailyOptions } from './daily-options';

const SLEEP = [60, 120, 240];
const config = {
  color: '#000',
  steps: SLEEP,
  texts: {
    daily: 'Naponta',
    average: '7 napos átlag',
    soFar: 'eddig',
    value: (v: number) => `${v} perc`,
    label: String,
    tick: String,
  },
};
const colors = { ink: '', ink3: '', line: '', surface: '', font: '' };
const bars = (count: number): DailyBar[] =>
  Array.from({ length: count }, (_, i) => ({
    day: `2026-11-${String(i + 1).padStart(2, '0')}`,
    value: i === 1 ? null : 400,
    average: 400,
    open: i === count - 1,
  }));
const options = (count: number) =>
  dailyOptions(
    bars(count),
    config,
    colors,
    'hu',
    new Date(2026, 10, count, 15),
  ) as {
    series: { data: unknown[] }[];
    xAxis: { axisLabel: { formatter: (day: string, i: number) => string } };
    tooltip: { formatter: (items: { dataIndex: number }[]) => HTMLElement };
  };

describe('dailyAxis', () => {
  it('starts at zero and ends above the highest bar', () => {
    expect(dailyAxis([528, 410], SLEEP)).toEqual({
      min: 0,
      max: 600,
      interval: 120,
    });
  });
});

describe('dailyOptions', () => {
  it('has no average line over a week, and names its days', () => {
    const { series, xAxis } = options(7);
    expect(series).toHaveLength(1);
    expect(xAxis.axisLabel.formatter('2026-11-06', 5)).toBe('P');
    expect(xAxis.axisLabel.formatter('2026-11-07', 6)).toBe('ma');
  });

  it('says that a day is not over, and that a day has no data', () => {
    const { series, tooltip } = options(30);
    expect(series).toHaveLength(2);
    expect(tooltip.formatter([{ dataIndex: 29 }]).textContent).toContain(
      '400 perc eddig',
    );
    expect(tooltip.formatter([{ dataIndex: 1 }]).textContent).toContain(
      'Naponta: –',
    );
  });
});
