import type {
  SymptomDto,
  TimelineDocumentDto,
  TimelineItemDto,
} from '@consilium/shared';

/** Newest first; on one day documents come first, undated ones at the end. */
export function mergeTimeline(
  documents: readonly TimelineDocumentDto[],
  symptoms: readonly SymptomDto[],
): TimelineItemDto[] {
  return [
    ...documents,
    ...symptoms.map((entry) => ({ kind: 'symptom' as const, ...entry })),
  ].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}
