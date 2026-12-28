import { valueAxis } from './trend-options';

const range = (low: number | null, high: number | null) => ({
  low,
  high,
  label: '',
});

describe('valueAxis', () => {
  it('contains the values and the whole range on round numbers', () => {
    expect(valueAxis([31, 37.94], range(75, 250))).toEqual({
      min: 0,
      max: 300,
      interval: 50,
    });
  });

  it('starts at zero when the range has no lower limit', () => {
    expect(valueAxis([3.6], range(null, 3.4)).min).toBe(0);
  });

  it('works for one value without a range, and for zero', () => {
    const { min, max } = valueAxis([5], null);
    expect(min).toBeLessThan(5);
    expect(max).toBeGreaterThan(5);
    expect(valueAxis([0], null).max).toBeGreaterThan(0);
  });

  it('keeps small numbers free of rounding noise', () => {
    const { min, max, interval } = valueAxis([0.41, 0.43], range(0.36, 0.46));
    expect([min, max, interval].map(String).every((s) => s.length < 6)).toBe(
      true,
    );
  });
});
