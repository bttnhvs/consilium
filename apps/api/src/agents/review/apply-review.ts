import {
  type AnswerBody,
  type AnswerFinding,
  type AnswerPart,
  type ReviewChange,
  reviewRules,
} from '@consilium/shared';
import * as z from 'zod/mini';
import { unitsAreKept, valuesAreQuoted } from '../answer/measured-values';
import { hasBroken } from '../../providers/llm/broken-text';
import { hasMedicationAdvice } from '../safety/medication-advice';

export const reviewSchema = z.object({
  issues: z.array(
    z.object({
      id: z.string(),
      rule: z.enum(reviewRules),
      action: z.enum(['remove', 'reword']),
      title: z.nullable(z.string()),
      text: z.nullable(z.string()),
    }),
  ),
});
export type ReviewOutput = z.infer<typeof reviewSchema>;
type Issue = ReviewOutput['issues'][number];

export interface ReviewItem {
  id: string;
  kind: 'lead' | 'finding' | 'missing' | 'question';
  title: string | null;
  text: string;
}

export interface Reviewable {
  body: AnswerBody;
  parts: AnswerPart[];
}

type Visit = (item: ReviewItem) => ReviewItem | null;

/** Walks through every text the user will read; the ids are stable. */
function walk({ body, parts }: Reviewable, visit: Visit): Reviewable {
  const visitBody = (content: AnswerBody, prefix: string): AnswerBody => {
    const lines = (
      kind: 'missing' | 'question',
      letter: string,
      items: string[],
    ) =>
      items.flatMap((text, i) => {
        const id = `${prefix}${letter}${i + 1}`;
        const kept = visit({ id, kind, title: null, text });
        return kept ? [kept.text] : [];
      });
    return {
      ...content,
      lead: content.lead
        ? (visit({
            id: `${prefix}lead`,
            kind: 'lead',
            title: null,
            text: content.lead,
          })?.text ?? null)
        : null,
      findings: content.findings.flatMap((finding, i): AnswerFinding[] => {
        const { title, text } = finding;
        const id = `${prefix}F${i + 1}`;
        const kept = visit({ id, kind: 'finding', title, text });
        return kept ? [{ ...finding, title: kept.title, text: kept.text }] : [];
      }),
      missing: lines('missing', 'M', content.missing),
      questions: lines('question', 'Q', content.questions),
    };
  };
  return {
    body: visitBody(body, ''),
    parts: parts.map((part, i) => ({
      ...part,
      body: part.body && visitBody(part.body, `S${i + 1}.`),
    })),
  };
}

export function reviewItems(answer: Reviewable): ReviewItem[] {
  const items: ReviewItem[] = [];
  walk(answer, (item) => {
    items.push(item);
    return item;
  });
  return items;
}

/** What is wrong with the review itself; the model gets one chance. */
export function reviewProblem(
  { issues }: ReviewOutput,
  items: ReviewItem[],
): string | null {
  const known = new Set(items.map(({ id }) => id));
  const unknown = issues.filter(({ id }) => !known.has(id));
  return unknown.length > 0
    ? `These ids are not in the list: ${unknown.map(({ id }) => id).join(', ')}. Return the whole list of issues again with the ids as given.`
    : null;
}

/** A new wording must not bring in advice or numbers of its own, or
 * change a unit: a small model once made 9 g/l of 9 µg/l. */
function reworded(item: ReviewItem, issue: Issue): ReviewItem | null {
  const text = issue.text?.trim();
  const title = issue.title?.trim() || null;
  if (issue.action !== 'reword' || !text) {
    return null;
  }
  const next = `${title ?? ''} ${text}`;
  const before = `${item.title ?? ''} ${item.text}`;
  return hasBroken(next) ||
    hasMedicationAdvice(next) ||
    !valuesAreQuoted(next, [before]) ||
    !unitsAreKept(next, before)
    ? null
    : { ...item, title, text };
}

export function applyReview<T extends Reviewable>(
  answer: T,
  { issues }: ReviewOutput,
): { answer: T; changes: ReviewChange[] } {
  const byId = new Map(issues.map((issue) => [issue.id, issue]));
  const changes: ReviewChange[] = [];
  const reviewed = walk(answer, (item) => {
    const issue = byId.get(item.id);
    if (!issue) {
      return item;
    }
    const next = reworded(item, issue);
    if (next && next.text === item.text && next.title === item.title) {
      // Small models report fine items with the wording they had.
      return item;
    }
    changes.push({ rule: issue.rule, action: next ? 'reworded' : 'removed' });
    return next;
  });
  return { answer: { ...answer, ...reviewed }, changes };
}
