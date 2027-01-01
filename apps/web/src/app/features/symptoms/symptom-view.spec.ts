import type { SymptomDto } from '@consilium/shared';
import { groupByDay, parseTags, tagCounts } from './symptom-view';

const entry = (date: string, ...tags: string[]): SymptomDto => ({
  id: `${date}-${tags.join()}`,
  date,
  text: 'Fejfájás',
  severity: 'mild',
  tags,
});
const items = [
  entry('2026-11-17', 'fáradtság'),
  entry('2026-11-15', 'csukló', 'fáradtság'),
  entry('2026-11-15'),
];

describe('symptom diary view', () => {
  it('reads tags as typed', () => {
    expect(parseTags(' Fáradtság, fejfájás,, fáradtság ,')).toEqual([
      'fáradtság',
      'fejfájás',
    ]);
    expect(parseTags('  ')).toEqual([]);
  });

  it('counts tags, the most used first', () => {
    expect(tagCounts(items)).toEqual([
      { tag: 'fáradtság', count: 2 },
      { tag: 'csukló', count: 1 },
    ]);
  });

  it('groups by day and filters by tag', () => {
    expect(groupByDay(items, null).map((d) => d.items.length)).toEqual([1, 2]);
    expect(groupByDay(items, 'csukló').map((d) => d.date)).toEqual([
      '2026-11-15',
    ]);
  });
});
