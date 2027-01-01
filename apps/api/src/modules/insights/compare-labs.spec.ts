import type { LabFlag } from '@consilium/shared';
import type { NumericLab } from '../labs/labs.repository';
import { compareLabs } from './compare-labs';

const lab = (
  date: string | null,
  valueNum: number,
  flag: LabFlag = 'normal',
  more: Partial<NumericLab['result']> = {},
): NumericLab => ({
  title: 'Lelet',
  originalName: 'lelet.pdf',
  institution: 'Példa Labor Kft.',
  date,
  result: {
    id: 'r',
    documentId: date ?? 'undated',
    userId: 'u',
    position: 0,
    analyteKey: 'ferritin',
    valueNum,
    valueText: null,
    unit: 'µg/l',
    refLow: 15,
    refHigh: 150,
    flag,
    printedName: 'Ferritin',
    printedValue: valueNum,
    printedUnit: 'µg/l',
    pageNo: 1,
    confidence: 'high',
    createdAt: new Date(0),
    updatedAt: new Date(0),
    ...more,
  },
});

const compare = (rows: NumericLab[], id = '2026-10-14', onlyIfNewest = true) =>
  compareLabs(rows, id, { onlyIfNewest }).map(({ reason, from, to }) => [
    reason,
    from,
    to,
  ]);

describe('compareLabs', () => {
  it.each([
    ['left_range', 20, 'normal', 14, 'low'],
    ['back_in_range', 14, 'low', 16, 'normal'],
    ['big_change', 100, 'normal', 80, 'normal'],
    ['big_change', 10, 'low', 7, 'low'],
  ] as const)('notices %s', (reason, from, before, to, after) => {
    expect(
      compare([lab('2026-03-10', from, before), lab('2026-10-14', to, after)]),
    ).toEqual([[reason, from, to]]);
  });

  it('notices three values moving one way, but not small wobble', () => {
    const three = (a: number, b: number, c: number) =>
      compare([
        lab('2025-09-05', a),
        lab('2026-03-10', b),
        lab('2026-10-14', c),
      ]);
    expect(three(100, 92, 84)).toEqual([['steady', 92, 84]]);
    expect(three(100, 99, 98)).toEqual([]);
    expect(three(92, 100, 88)).toEqual([]);
  });

  it('says nothing about a first value, an old or an undated document', () => {
    expect(compare([lab('2026-10-14', 5, 'low')])).toEqual([]);
    const later = lab('2026-12-01', 30);
    const rows = [lab('2026-03-10', 50), lab('2026-10-14', 5, 'low'), later];
    expect(compare(rows)).toEqual([]);
    // What was already noticed stays when a newer document arrives.
    expect(compare(rows, '2026-10-14', false)).toEqual([['left_range', 50, 5]]);
    expect(
      compare([lab('2026-03-10', 50), lab(null, 5, 'low')], 'undated'),
    ).toEqual([]);
  });

  it('does not trust an uncertain reading on either side', () => {
    const unsure = { confidence: 'low' as const };
    expect(
      compare([
        lab('2026-03-10', 50, 'normal', unsure),
        lab('2026-10-14', 5, 'low'),
      ]),
    ).toEqual([]);
    expect(
      compare([lab('2026-03-10', 50), lab('2026-10-14', 5, 'low', unsure)]),
    ).toEqual([]);
  });

  it('never compares different units', () => {
    expect(
      compare([
        lab('2026-03-10', 50, 'normal', { unit: 'ng/ml' }),
        lab('2026-10-14', 5, 'low'),
      ]),
    ).toEqual([]);
  });

  it('adds what stays outside only next to real news', () => {
    const iron = { analyteKey: 'iron' };
    const stays = [
      lab('2026-03-10', 5, 'low', iron),
      lab('2026-10-14', 5.1, 'low', iron),
    ];
    expect(compare(stays)).toEqual([]);
    expect(
      compare([...stays, lab('2026-03-10', 20), lab('2026-10-14', 14, 'low')]),
    ).toEqual([
      ['left_range', 20, 14],
      ['still_outside', 5, 5.1],
    ]);
  });
});
