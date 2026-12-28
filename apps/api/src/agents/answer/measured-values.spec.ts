import { measuredValues, valuesAreQuoted } from './measured-values';

describe('measuredValues', () => {
  it.each([
    ['A ferritin 11 µg/l, az LDL 3,6 mmol/l.', [11, 3.6]],
    ['A vérnyomás 128/82 Hgmm volt.', [128, 82]],
    ['A tartomány 15–150 μg/l.', [15, 150]],
    ['HbA1c 5.4%, 7,1 G/l fehérvérsejt', [5.4, 7.1]],
    ['A 2 leletből az egyik 2025-ös, 3 hónap múlva kontroll.', []],
    ['25-OH-D-vitamin, 12 lelet', []],
  ])('%s', (text, values) => {
    expect(measuredValues(text)).toEqual(values);
  });
});

it('accepts a value printed with another decimal sign', () => {
  expect(valuesAreQuoted('3.6 mmol/l', ['LDL 3,6 H'])).toBe(true);
  expect(valuesAreQuoted('3.7 mmol/l', ['LDL 3,6 H'])).toBe(false);
});
