import type { AnswerBody, AnswerFinding } from '@consilium/shared';
import { hasMedicationAdvice } from '../safety/medication-advice';
import type { SpecialistAnswer } from './answer.schema';
import { findQuote } from './find-quote';
import { valuesAreQuoted } from './measured-values';

export interface VerifiedCitation {
  ref: number;
  documentId: string;
  pageNo: number;
  /** As the page has it. */
  quote: string;
}

export interface CheckedAnswer {
  body: AnswerBody;
  citations: VerifiedCitation[];
  /** For the model, when it may still correct the answer. */
  problems: string[];
}

/** A document the model may cite, by its short id. */
export interface CitableDocument {
  documentId: string;
  pages: { pageNo: number; text: string }[];
}

type Finding = SpecialistAnswer['findings'][number];

const same = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Keeps only what can be shown: statements about documents with a quote that
 * really is on the page, values that are in the quotes, no medication advice.
 */
export function checkAnswer(
  answer: SpecialistAnswer,
  documents: ReadonlyMap<string, CitableDocument>,
  /** What the user entered: values from there need no document. */
  entered: string[] = [],
): CheckedAnswer {
  const citations: VerifiedCitation[] = [];
  const problems: string[] = [];
  const findings: AnswerFinding[] = [];

  const refOf = (found: Omit<VerifiedCitation, 'ref'>): number => {
    const known = citations.find(
      (c) =>
        c.documentId === found.documentId &&
        c.pageNo === found.pageNo &&
        same(c.quote, found.quote),
    );
    if (known) {
      return known.ref;
    }
    const ref = citations.length + 1;
    citations.push({ ref, ...found });
    return ref;
  };

  answer.findings.forEach((finding, index) => {
    const verified = finding.citations.map((c) => locate(c, documents));
    const kept = verified.flatMap((c) => (c ? [c] : []));
    const problem = problemOf(finding, verified.includes(null), kept);
    if (problem) {
      problems.push(`Finding ${index + 1}: ${problem}`);
    }
    // One bad citation next to a good one is dropped by itself.
    if (problem && problemOf(finding, false, kept)) {
      return;
    }
    findings.push({
      title: finding.title?.trim() || null,
      text: finding.text.trim(),
      basis: finding.basis,
      attention: finding.attention,
      refs: [...new Set(kept.map(refOf))],
    });
  });

  const quotes = [...citations.map((c) => c.quote), ...entered];
  const omitted = answer.findings.length - findings.length;
  const leadProblem = adviceOrValues(answer.lead, quotes);
  if (leadProblem) {
    problems.push(`Lead: ${leadProblem}`);
  }
  const plain = (name: string, items: string[]) =>
    items
      .map((item) => item.trim())
      .filter((item, index) => {
        const problem = item === '' ? null : adviceOrValues(item, quotes);
        if (problem) {
          problems.push(`${name} ${index + 1}: ${problem}`);
        }
        return item !== '' && !problem;
      });

  return {
    body: {
      // The lead may rest on a finding that was left out.
      lead: leadProblem || omitted > 0 ? null : answer.lead.trim() || null,
      findings,
      missing: plain('Missing', answer.missing),
      questions: answer.questions
        .map((question) => question.trim())
        // Asking the doctor about a dose is what we want to see here.
        .filter((q) => q !== '' && valuesAreQuoted(q, quotes)),
      omitted,
    },
    citations,
    problems,
  };
}

/** Nothing is left to show: the run counts as failed. */
export const isEmptyAnswer = ({ body }: CheckedAnswer): boolean =>
  !body.lead && body.findings.length === 0 && body.missing.length === 0;

function problemOf(
  finding: Finding,
  hasBadCitation: boolean,
  kept: { quote: string }[],
): string | null {
  if (hasBadCitation) {
    return 'a quote is not on the cited page. Copy it word for word from the tool result, in one continuous piece.';
  }
  if (finding.basis === 'documents' && kept.length === 0) {
    return 'it says something about the documents without a citation.';
  }
  const text = `${finding.title ?? ''} ${finding.text}`;
  if (hasMedicationAdvice(text)) {
    return ADVICE;
  }
  if (
    finding.basis === 'documents' &&
    !valuesAreQuoted(
      text,
      kept.map((c) => c.quote),
    )
  ) {
    return 'a measured value is not in its quotes. Use values as printed and quote the line that has them.';
  }
  return null;
}

const ADVICE =
  'it tells the user to start, stop or change a medication. Remove that and refer to the treating doctor.';

function adviceOrValues(text: string, quotes: string[]): string | null {
  if (hasMedicationAdvice(text)) {
    return ADVICE;
  }
  return valuesAreQuoted(text, quotes)
    ? null
    : 'it has a measured value that no verified quote contains.';
}

function locate(
  citation: Finding['citations'][number],
  documents: ReadonlyMap<string, CitableDocument>,
): Omit<VerifiedCitation, 'ref'> | null {
  const document = documents.get(citation.doc.trim().toUpperCase());
  if (!document) {
    return null;
  }
  // The cited page first; a wrong page number is corrected, not refused.
  const pages = [...document.pages].sort(
    (a, b) =>
      Number(b.pageNo === citation.page) - Number(a.pageNo === citation.page),
  );
  for (const page of pages) {
    const quote = findQuote(page.text, citation.quote);
    if (quote) {
      return { documentId: document.documentId, pageNo: page.pageNo, quote };
    }
  }
  return null;
}
