import type { Specialty, TimelineDocumentDto } from '@consilium/shared';
import { groupTimeline, parseFilter, filterChips } from './timeline-view';

const item = (
  date: string | null,
  specialty: Specialty | null = 'laboratory',
): TimelineDocumentDto => ({
  kind: 'document',
  documentId: `${date}-${specialty}`,
  date,
  title: 'Lelet',
  docType: 'lab',
  specialty,
  institution: null,
  summary: null,
  outOfRange: 0,
});

const items = [
  item('2026-10-14'),
  item('2026-02-01', 'dermatology'),
  item('2025-03-01'),
  item(null, null),
];

it('groups by year and keeps undated documents apart', () => {
  const { years, undated } = groupTimeline(items, null);
  expect(years.map((y) => [y.year, y.items.length])).toEqual([
    ['2026', 2],
    ['2025', 1],
  ]);
  expect(undated).toHaveLength(1);
});

it('filters by specialty, undated ones too', () => {
  const { years, undated } = groupTimeline(items, 'dermatology');
  expect(years.map((y) => y.year)).toEqual(['2026']);
  expect(undated).toEqual([]);
  expect(groupTimeline(items, 'other').undated).toHaveLength(1);
});

it('counts chips and keeps a selected empty one', () => {
  expect(filterChips(items, 'cardiology')).toEqual([
    { filter: 'laboratory', count: 2 },
    { filter: 'dermatology', count: 1 },
    { filter: 'other', count: 1 },
    { filter: 'cardiology', count: 0 },
  ]);
  expect(parseFilter('nonsense')).toBeNull();
});

it('lists symptoms under their own filter', () => {
  const symptom = {
    kind: 'symptom' as const,
    id: 's',
    date: '2026-11-17',
    text: 'Fejfájás',
    severity: 'mild' as const,
    tags: [],
  };
  const all = [symptom, ...items];
  expect(filterChips(all, null)[0]).toEqual({ filter: 'symptoms', count: 1 });
  expect(groupTimeline(all, 'symptoms').years[0]?.items).toEqual([symptom]);
  expect(parseFilter('symptoms')).toBe('symptoms');
});
