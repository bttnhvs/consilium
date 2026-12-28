import { findQuote } from './find-quote';

const PAGE = `# Laborlelet

| Vizsgálat | Eredmény | Egység | Referencia |
| --- | --- | --- | --- |
| Ferritin | 11 L | µg/l | 15–150 |
| LDL-koleszterin | **3,6** H | mmol/l | < 3,4 |

Javaslat: kontroll vérvétel
3 hónap múlva.`;

describe('findQuote', () => {
  it.each([
    ['| Ferritin | 11 L | µg/l | 15–150 |', 'Ferritin · 11 L · µg/l · 15–150'],
    ['Ferritin 11 L μg/l 15-150', 'Ferritin · 11 L · µg/l · 15–150'],
    ['Ferritin · 11 L', 'Ferritin · 11 L'],
    ['ldl‑koleszterin 3,6 H', 'LDL-koleszterin · 3,6 H'],
    ['kontroll vérvétel 3 hónap', 'kontroll vérvétel\n3 hónap'],
  ])('finds %j as the page has it', (quote, found) => {
    expect(findQuote(PAGE, quote)).toBe(found);
  });

  it.each([
    ['a changed value', 'Ferritin | 12 L | µg/l'],
    ['a number cut short', 'Ferritin | 1'],
    ['a decimal cut short', 'LDL-koleszterin 3'],
    ['a word cut short', 'kontroll vérvét'],
    ['two joined pieces', 'Ferritin 11 L LDL-koleszterin 3,6'],
    ['a translation', 'follow-up blood test in 3 months'],
    ['a dropped accent', 'kontroll vervetel'],
    ['something too short to prove anything', '11 L'],
    ['nothing', ''],
  ])('refuses %s', (_, quote) => {
    expect(findQuote(PAGE, quote)).toBeNull();
  });
});
