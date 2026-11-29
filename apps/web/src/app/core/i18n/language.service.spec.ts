import { initialLocale } from './language.service';

describe('initialLocale', () => {
  it('prefers a valid saved choice', () => {
    expect(initialLocale('en', ['hu-HU'])).toBe('en');
  });

  it('ignores an invalid saved value and uses the browser language', () => {
    expect(initialLocale('de', ['en-GB', 'hu'])).toBe('en');
  });

  it('falls back to Hungarian', () => {
    expect(initialLocale(null, ['de-DE', 'fr'])).toBe('hu');
    expect(initialLocale(null, [])).toBe('hu');
  });
});
