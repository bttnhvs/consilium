import type { LabResultRow } from '../../db/schema';
import type { NumericLab } from './labs.repository';
import { toAnalytes } from './labs.service';

const row = (
  analyteKey: string,
  date: string | null,
  valueNum: number,
  flag: LabResultRow['flag'] = 'normal',
): NumericLab => ({
  title: 'Lelet',
  originalName: 'lelet.pdf',
  institution: 'Példa Labor Kft.',
  date,
  result: {
    id: `${analyteKey}-${date}`,
    documentId: 'd',
    userId: 'u',
    position: 0,
    analyteKey,
    valueNum,
    valueText: null,
    unit: 'x',
    refLow: null,
    refHigh: null,
    flag,
    printedName: 'Nyers név',
    printedValue: valueNum,
    printedUnit: 'x',
    pageNo: 1,
    confidence: 'high',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
});

describe('toAnalytes', () => {
  it('takes the newest dated value as the latest', () => {
    const [ferritin] = toAnalytes([
      row('ferritin', '2025-01-01', 30),
      row('ferritin', '2026-01-01', 20),
      row('ferritin', null, 99),
    ]);
    expect(ferritin).toMatchObject({ count: 3, latest: { value: 20 } });
  });

  it('lists out-of-range analytes first, then by Hungarian name', () => {
    const keys = toAnalytes([
      row('tsh', '2026-01-01', 1),
      row('albumin', '2026-01-01', 1),
      row('iron', '2026-01-01', 1, 'low'),
    ]).map((a) => a.key);
    expect(keys).toEqual(['iron', 'albumin', 'tsh']);
  });

  it('shows the printed name of an unknown analyte', () => {
    expect(toAnalytes([row('raw:x@', '2026-01-01', 1)])[0]?.name).toEqual({
      hu: 'Nyers név',
      en: 'Nyers név',
    });
  });
});
