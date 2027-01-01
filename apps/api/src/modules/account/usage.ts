import {
  type UsageDto,
  type UsagePurpose,
  usagePurposes,
} from '@consilium/shared';
import type { AgentUsage } from './usage.repository';

/** The steps of a consultation have many names, the others a fixed one. */
export function purposeOf(agentId: string): UsagePurpose {
  if (agentId.startsWith('ingestion.')) return 'documents';
  if (agentId === 'document.explain') return 'explanations';
  return agentId === 'search.embed' ? 'search' : 'questions';
}

export function usageItems(
  runs: AgentUsage[],
  questions: number,
): UsageDto['items'] {
  return usagePurposes.map((purpose) => {
    const own = runs.filter(({ agentId }) => purposeOf(agentId) === purpose);
    const most = (key: 'calls' | 'documents') =>
      own.reduce((max, run) => Math.max(max, run[key]), 0);
    return {
      purpose,
      // A document takes several calls, and so does a question.
      count:
        purpose === 'questions'
          ? questions
          : most(purpose === 'documents' ? 'documents' : 'calls'),
      tokens: own.reduce((sum, { tokens }) => sum + tokens, 0),
    };
  });
}
