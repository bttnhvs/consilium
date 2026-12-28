import type { Extraction } from '@consilium/shared';
import { ANALYTES } from './analytes';
import {
  analyteName,
  nameKey,
  normalizeLab,
  normalizeUnit,
} from './normalize-lab';

type Printed = Extraction['labValues'][number];
const lab = (
  name: string,
  valueNum: number | null,
  unit: string | null,
  rest: Partial<Printed> = {},
) =>
  normalizeLab(
    {
      name,
      valueNum,
      valueText: null,
      unit,
      refLow: null,
      refHigh: null,
      flag: null,
      page: 1,
      confidence: 'high',
      ...rest,
    },
    0,
  );

describe('normalizeLab', () => {
  it('joins the names two laboratories use for one test', () => {
    const names = [
      'D-vitamin (25-OH)',
      'D3-vitamin (25-OH)',
      '25-OH-D-vitamin',
      '25-OH D3',
      '25(OH)D',
      'Vitamin D3',
    ];
    for (const name of names) {
      expect([name, lab(name, 38, 'nmol/l').analyteKey]).toEqual([
        name,
        'vitamin_d_25oh',
      ]);
    }
    expect(lab('Vas (szérum)', 9, 'µmol/l').analyteKey).toBe('iron');
    expect(lab('Se. Ferritin', 9, 'µg/l').analyteKey).toBe('ferritin');
    expect(lab('KOLESZTERIN (ÖSSZES)', 5, 'mmol/L').analyteKey).toBe(
      'cholesterol_total',
    );
  });

  it('converts the value and the range together', () => {
    expect(
      lab('25-OH D3', 20, 'ng/mL', { refLow: 30, refHigh: 100 }),
    ).toMatchObject({
      analyteKey: 'vitamin_d_25oh',
      valueNum: 49.92,
      refLow: 74.88,
      refHigh: 249.6,
      unit: 'nmol/l',
      flag: 'low',
      printedValue: 20,
      printedUnit: 'ng/mL',
    });
    expect(lab('HbA1c', 42, 'mmol/mol').valueNum).toBeCloseTo(5.99, 2);
    expect(lab('Hemoglobin', 13.8, 'g/dl').valueNum).toBe(138);
    expect(lab('Hematokrit', 41, '%').valueNum).toBe(0.41);
    expect(lab('Kreatinin', 1, 'mg/dl').valueNum).toBe(88.42);
  });

  it('reads giga and gram per litre by the test, not by the letter', () => {
    expect(lab('Fehérvérsejt', 6.4, 'G/l')).toMatchObject({
      analyteKey: 'wbc',
      valueNum: 6.4,
    });
    for (const unit of ['10^9/l', '×10⁹/L', '10*9/l', '10^3/µl']) {
      expect([unit, lab('WBC', 6.4, unit).analyteKey]).toEqual([unit, 'wbc']);
    }
    expect(lab('Hemoglobin', 138, 'g/l').analyteKey).toBe('hemoglobin');
  });

  it('keeps the share and the count of white cells apart', () => {
    expect(lab('Neutrofil', 55, '%').analyteKey).toBe('neutrophils_pct');
    expect(lab('Neutrofil', 3.4, 'G/l').analyteKey).toBe('neutrophils_abs');
  });

  it('never joins what it is not sure about', () => {
    // Another sample.
    expect(lab('Vizelet glükóz', 5, 'mmol/l').analyteKey).not.toBe('glucose');
    // A unit that cannot be converted, or none at all.
    expect(lab('Glükóz', 5, 'furcsa').analyteKey).toBe('glucose@furcsa');
    expect(lab('Glükóz', 5, null).analyteKey).toBe('glucose@');
    // A different test with a similar name.
    expect(lab('Kreatinin clearance', 90, 'ml/min').analyteKey).toBe(
      'raw:clearance kreatinin@ml/min',
    );
    expect(lab('Ionizált kalcium', 1.2, 'mmol/l').analyteKey).not.toBe(
      'calcium',
    );
  });

  it('gives an unknown test its own trend with its printed unit', () => {
    const a = lab('Kitalált marker', 3, 'U/ml');
    expect(a).toMatchObject({ unit: 'U/ml', valueNum: 3 });
    expect(lab('kitalált  MARKER', 4, 'u/ml').analyteKey).toBe(a.analyteKey);
    expect(analyteName(a.analyteKey)).toBeNull();
  });

  it('flags by the printed range and trusts a printed mark', () => {
    const range = { refLow: 15, refHigh: 150 };
    expect(lab('Ferritin', 9, 'µg/l', range).flag).toBe('low');
    expect(lab('Ferritin', 200, 'µg/l', range).flag).toBe('high');
    expect(lab('Ferritin', 15, 'µg/l', range).flag).toBe('normal');
    expect(lab('Ferritin', 15, 'µg/l', { ...range, flag: 'low' }).flag).toBe(
      'low',
    );
    expect(lab('Ferritin', 9, 'µg/l').flag).toBeNull();
    expect(lab('LDL', 3.6, 'mmol/l', { refHigh: 3.4 }).flag).toBe('high');
  });

  it('keeps a text result', () => {
    expect(lab('HBsAg', null, null, { valueText: 'negatív' })).toMatchObject({
      valueNum: null,
      valueText: 'negatív',
    });
  });
});

describe('dictionary', () => {
  it('has unique keys and units that normalise to themselves', () => {
    expect(new Set(ANALYTES.map((a) => a.key)).size).toBe(ANALYTES.length);
    for (const { key, units } of ANALYTES) {
      for (const unit of Object.keys(units ?? {})) {
        expect([key, normalizeUnit(unit)]).toEqual([key, unit]);
      }
    }
  });

  it('never gives one name and unit to two analytes', () => {
    const seen = new Map<string, string>();
    for (const { key, names, unit, units } of ANALYTES) {
      const all = [normalizeUnit(unit ?? ''), ...Object.keys(units ?? {})];
      for (const name of new Set(names.map(nameKey))) {
        for (const u of all) {
          const id = `${name}|${u}`;
          expect([id, seen.get(id) ?? key]).toEqual([id, key]);
          seen.set(id, key);
        }
      }
    }
  });
});
