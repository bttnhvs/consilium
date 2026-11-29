import { greetingKey, longDate } from './greeting';

const at = (hour: number) => new Date(2026, 10, 29, hour, 0);

describe('greetingKey', () => {
  it('follows the prototype cut-offs', () => {
    expect(greetingKey(at(7))).toBe('dashboard.greeting.morning');
    expect(greetingKey(at(10))).toBe('dashboard.greeting.day');
    expect(greetingKey(at(17))).toBe('dashboard.greeting.day');
    expect(greetingKey(at(18))).toBe('dashboard.greeting.evening');
  });
});

describe('longDate', () => {
  it('formats in Hungarian and British English', () => {
    expect(longDate(at(12), 'hu')).toBe('2026. november 29., vasárnap');
    // Separators vary with the ICU version, so check the parts.
    const en = longDate(at(12), 'en');
    expect(en).toContain('Sunday');
    expect(en).toContain('29 November 2026');
  });
});
