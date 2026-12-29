import { seriesAxis } from './series-options';

describe('seriesAxis', () => {
  it('keeps small changes small', () => {
    const { min, max } = seriesAxis([63.1, 63.3], 3);
    expect(max - min).toBeGreaterThanOrEqual(3);
  });

  it('holds every value between round numbers', () => {
    expect(seriesAxis([71, 186, 120, 80], 20)).toEqual({
      min: 50,
      max: 200,
      interval: 50,
    });
  });
});
