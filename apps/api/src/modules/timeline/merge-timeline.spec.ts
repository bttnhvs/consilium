import type { SymptomDto, TimelineDocumentDto } from '@consilium/shared';
import { mergeTimeline } from './merge-timeline';

const document = (date: string | null) =>
  ({ kind: 'document', date }) as TimelineDocumentDto;
const symptom = (date: string) => ({ date }) as SymptomDto;

it('puts documents and symptoms in one order, undated last', () => {
  const merged = mergeTimeline(
    [document('2026-10-14'), document('2026-02-01'), document(null)],
    [symptom('2026-11-17'), symptom('2026-10-14')],
  );
  expect(merged.map(({ kind, date }) => `${kind} ${date}`)).toEqual([
    'symptom 2026-11-17',
    'document 2026-10-14',
    'symptom 2026-10-14',
    'document 2026-02-01',
    'document null',
  ]);
});
