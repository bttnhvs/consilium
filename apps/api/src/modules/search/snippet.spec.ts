import { plainText, snippet } from './snippet';

const table = `# Lelet

| Vizsgálat | Eredmény | Egység |
| --- | --- | --- |
| Hemoglobin | 138 | g/l |
| **Ferritin** | 11 L | µg/l |`;

describe('snippet', () => {
  it('turns Markdown tables into readable text', () => {
    expect(plainText(table)).toBe(
      'Lelet\nVizsgálat · Eredmény · Egység\nHemoglobin · 138 · g/l\nFerritin · 11 L · µg/l',
    );
  });

  it('drops empty cells at the end of a row', () => {
    expect(plainText('| Ferritin | 34 | |')).toBe('Ferritin · 34');
  });

  it('starts at the line of the match and marks the word', () => {
    expect(snippet(table, ['ferritin'])).toEqual([
      { text: '… ', match: false },
      { text: 'Ferritin', match: true },
      { text: ' · 11 L · µg/l', match: false },
    ]);
  });

  it('matches without accents and inside compounds', () => {
    const marked = (text: string, prefix: string) =>
      snippet(text, [prefix])
        .filter((p) => p.match)
        .map((p) => p.text);
    expect(marked('A vérnyomásom magas', 'vernyomas')).toEqual(['vérnyomásom']);
    expect(marked('25-OH-D-vitamin 48', 'vitamin')).toEqual([
      '25-OH-D-vitamin',
    ]);
  });

  it('shows the start of the passage when no word matches', () => {
    expect(snippet('TSH 2,1 mIU/l', [])).toEqual([
      { text: 'TSH 2,1 mIU/l', match: false },
    ]);
  });

  it('keeps document text as text', () => {
    const parts = snippet('<img src=x onerror=alert(1)> ferritin', [
      'ferritin',
    ]);
    expect(parts[0]).toEqual({
      text: '<img src=x onerror=alert(1)> ',
      match: false,
    });
  });

  it('limits the length', () => {
    const text = snippet('szó '.repeat(500), [])
      .map((p) => p.text)
      .join('');
    expect(text.length).toBeLessThan(240);
  });
});
