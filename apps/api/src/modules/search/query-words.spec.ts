import { toTerms } from './query-words';

describe('toTerms', () => {
  it('matches the typed word as a prefix and the stem exactly', () => {
    const [term] = toTerms([{ stems: ['vérnyomás'], words: ['vernyomasom'] }]);
    expect(term?.tsquery).toBe("'vernyomasom':* | 'vérnyomás' | 'vernyomas'");
  });

  it('drops stop words', () => {
    expect(toTerms([{ stems: [], words: ['mikor'] }])).toEqual([]);
  });

  it('does not search for the short part of a compound', () => {
    const [term] = toTerms([
      {
        stems: ['d', 'd-vitam', 'vitam'],
        words: ['d', 'd-vitamin', 'vitamin'],
      },
    ]);
    expect(term?.tsquery).not.toContain("'d':*");
    expect(term?.tsquery).not.toContain("'d'");
    expect(term?.tsquery).toContain("'vitamin':*");
  });

  it('escapes quotes and backslashes', () => {
    const [term] = toTerms([{ stems: ["o'b"], words: ["o'b\\"] }]);
    expect(term?.tsquery).toContain("'o''b\\\\':*");
  });
});
