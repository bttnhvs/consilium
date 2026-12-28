import type { LabPointDto } from '@consilium/shared';
import { datedPoints, printedNames, rangesDiffer } from './trend-view';

const point = (over: Partial<LabPointDto>, name = 'Ferritin'): LabPointDto => ({
  documentId: 'd',
  documentTitle: 'Lelet',
  institution: null,
  page: 1,
  date: '2026-01-01',
  value: 1,
  refLow: 15,
  refHigh: 150,
  flag: 'low',
  confidence: 'high',
  printed: { name, value: 1, unit: null },
  converted: false,
  ...over,
});

it('leaves undated values off the chart', () => {
  expect(datedPoints([point({}), point({ date: null })])).toHaveLength(1);
});

it('lists really different names only', () => {
  expect(
    printedNames([
      point({}, 'Ferritin'),
      point({}, 'FERRITIN '),
      point({}, 'Ferritin (szérum)'),
    ]),
  ).toEqual(['Ferritin', 'Ferritin (szérum)']);
});

it('notices when laboratories print different ranges', () => {
  expect(rangesDiffer([point({}), point({})])).toBe(false);
  expect(rangesDiffer([point({}), point({ refLow: 20 })])).toBe(true);
});
