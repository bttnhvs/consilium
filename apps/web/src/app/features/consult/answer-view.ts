import type {
  AnswerBody,
  AnswerCitationDto,
  AnswerFinding,
} from '@consilium/shared';

export interface FindingView extends Omit<AnswerFinding, 'refs'> {
  sources: { ref: number; citation: AnswerCitationDto | null }[];
}

/** Findings with their sources; null marks one of a deleted document. */
export function findingViews(
  body: AnswerBody,
  citations: AnswerCitationDto[],
): FindingView[] {
  const byRef = new Map(citations.map((c) => [c.ref, c]));
  return body.findings.map(({ refs, ...finding }) => ({
    ...finding,
    sources: refs.map((ref) => ({ ref, citation: byRef.get(ref) ?? null })),
  }));
}
