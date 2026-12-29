import { unitsAreKept } from './measured-values';

describe('unitsAreKept', () => {
  const original = 'A ferritin 9 µg/l, az átlag 122/77 Hgmm, a súly 63,4 kg.';

  it.each([
    'A ferritin 9 μg/l volt.', // the Greek letter
    'Az átlag 122/77 Hgmm, a súly 63.4 kg.',
    'A 9 érték alacsony, 30 napja mérted.',
  ])('accepts %s', (text) => {
    expect(unitsAreKept(text, original)).toBe(true);
  });

  it.each(['A ferritin 9 g/l.', 'A ferritin 9 mg/l.', 'A súly 63,4 g.'])(
    'refuses %s',
    (text) => {
      expect(unitsAreKept(text, original)).toBe(false);
    },
  );
});
