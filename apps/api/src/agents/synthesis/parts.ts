import type { AnswerBody, AnswerFinding } from '@consilium/shared';
import * as z from 'zod/mini';
import type { VerifiedCitation } from '../answer/check-answer';
import { valuesAreQuoted } from '../answer/measured-values';
import { hasMedicationAdvice } from '../safety/medication-advice';

/** The checked answer of one specialist. */
export interface CheckedPart {
  agentId: string;
  body: AnswerBody;
  citations: VerifiedCitation[];
}

/** A finding as the synthesis knows it. */
export interface NumberedFinding extends AnswerFinding {
  id: string;
  agentId: string;
}

export const synthesisSchema = z.object({
  lead: z.string(),
  findings: z.array(
    z.object({
      title: z.nullable(z.string()),
      text: z.string(),
      from: z.array(z.string()),
      attention: z.boolean(),
    }),
  ),
  missing: z.array(z.string()),
  questions: z.array(z.string()),
});
export type SynthesisOutput = z.infer<typeof synthesisSchema>;

/** One numbering of the sources for the whole answer. */
export function joinCitations<T extends CheckedPart>(
  parts: T[],
): { parts: T[]; citations: VerifiedCitation[] } {
  const citations: VerifiedCitation[] = [];
  const joined = parts.map((part) => {
    const refs = new Map(
      part.citations.map((citation) => {
        let same = citations.find(
          (c) =>
            c.documentId === citation.documentId &&
            c.pageNo === citation.pageNo &&
            c.quote === citation.quote,
        );
        if (!same) {
          same = { ...citation, ref: citations.length + 1 };
          citations.push(same);
        }
        return [citation.ref, same.ref];
      }),
    );
    const findings = part.body.findings.map((finding) => ({
      ...finding,
      refs: [
        ...new Set(
          finding.refs.flatMap((ref) => {
            const joinedRef = refs.get(ref);
            return joinedRef ? [joinedRef] : [];
          }),
        ),
      ],
    }));
    return { ...part, body: { ...part.body, findings } };
  });
  return { parts: joined, citations };
}

export const numbered = (parts: CheckedPart[]): NumberedFinding[] =>
  parts
    .flatMap(({ agentId, body }) =>
      body.findings.map((finding) => ({ ...finding, agentId })),
    )
    .map((finding, index) => ({ ...finding, id: `F${index + 1}` }));

/**
 * Lets the summary say only what the specialists found: sources and basis
 * come from the findings it rests on, never from the model.
 */
export function checkSynthesis(
  output: SynthesisOutput,
  source: NumberedFinding[],
  citations: VerifiedCitation[],
): { body: AnswerBody; problems: string[] } {
  const problems: string[] = [];
  const byId = new Map(source.map((finding) => [finding.id, finding]));
  const printed = [
    ...citations.map(({ quote }) => quote),
    ...source.map(({ title, text }) => `${title ?? ''} ${text}`),
  ];
  const textProblem = (text: string): string | null => {
    if (hasMedicationAdvice(text)) {
      return 'it tells the user to start, stop or change a medication. Refer to the treating doctor instead.';
    }
    return valuesAreQuoted(text, printed)
      ? null
      : 'it has a measured value that no finding contains.';
  };

  const findings = output.findings.flatMap((finding, index) => {
    const from = [...new Set(finding.from.map((id) => id.trim()))];
    const rests = from.flatMap((id) => byId.get(id) ?? []);
    const bases = new Set(rests.map(({ basis }) => basis));
    const problem =
      rests.length === 0 || rests.length < from.length
        ? 'its "from" has to name findings from the list.'
        : bases.has('general') && bases.size > 1
          ? 'it joins general knowledge with something about the user. Make two findings of it.'
          : textProblem(`${finding.title ?? ''} ${finding.text}`);
    if (problem) {
      problems.push(`Finding ${index + 1}: ${problem}`);
      return [];
    }
    return [
      {
        title: finding.title?.trim() || null,
        text: finding.text.trim(),
        basis: bases.has('documents')
          ? ('documents' as const)
          : (rests[0]?.basis ?? 'general'),
        attention: finding.attention && rests.some((r) => r.attention),
        refs: [...new Set(rests.flatMap(({ refs }) => refs))],
        said: [...new Set(rests.map(({ agentId }) => agentId))],
      },
    ];
  });

  const leadProblem = textProblem(output.lead);
  if (leadProblem) {
    problems.push(`Lead: ${leadProblem}`);
  }
  const left = output.findings.length > findings.length;
  const clean = (items: string[]) =>
    items.map((item) => item.trim()).filter(Boolean);
  return {
    body: {
      // The lead may rest on a finding that was left out.
      lead: leadProblem || left ? null : output.lead.trim() || null,
      findings,
      missing: clean(output.missing).filter((item) => !textProblem(item)),
      questions: clean(output.questions).filter((item) =>
        valuesAreQuoted(item, printed),
      ),
      omitted: 0,
    },
    problems,
  };
}

const MAX_FINDINGS = 6;

/** Without a summary: the first findings of everyone in turn. */
export function plainSummary(parts: CheckedPart[]): AnswerBody {
  const longest = Math.max(0, ...parts.map((p) => p.body.findings.length));
  const inTurn = Array.from({ length: longest }, (_, i) =>
    parts.flatMap(({ agentId, body }) => {
      const finding = body.findings[i];
      return finding ? [{ ...finding, said: [agentId] }] : [];
    }),
  ).flat();
  const all = (key: 'missing' | 'questions') => [
    ...new Set(parts.flatMap(({ body }) => body[key])),
  ];
  return {
    lead: null,
    findings: inTurn.slice(0, MAX_FINDINGS),
    missing: all('missing'),
    questions: all('questions').slice(0, 4),
    omitted: 0,
  };
}
