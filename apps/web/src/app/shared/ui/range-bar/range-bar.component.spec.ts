import { rangeGeometry } from './range-bar.component';

describe('rangeGeometry', () => {
  it('flags values below, inside and above the range', () => {
    expect(rangeGeometry(38, 75, 250).flag).toBe('low');
    expect(rangeGeometry(100, 75, 250).flag).toBe('in');
    expect(rangeGeometry(300, 75, 250).flag).toBe('high');
  });

  it('keeps the dot on the bar and the band inside it', () => {
    for (const value of [-10, 0, 38, 1000]) {
      const g = rangeGeometry(value, 75, 250);
      expect(g.dot).toBeGreaterThanOrEqual(0);
      expect(g.dot).toBeLessThanOrEqual(100);
      expect(g.bandLeft).toBeGreaterThanOrEqual(0);
      expect(g.bandLeft + g.bandWidth).toBeLessThanOrEqual(100);
    }
  });

  it('places a value on the low edge exactly on the band edge', () => {
    const g = rangeGeometry(15, 15, 150);
    expect(g.flag).toBe('in');
    expect(g.dot).toBeCloseTo(g.bandLeft, 5);
  });

  it('handles an upper limit only ("< 5,0")', () => {
    const g = rangeGeometry(1.2, null, 5);
    expect(g.flag).toBe('in');
    expect(rangeGeometry(7, null, 5).flag).toBe('high');
  });
});
