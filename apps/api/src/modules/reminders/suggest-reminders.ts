import { createHash } from 'node:crypto';
import type { Extraction, ReminderSuggestionDto } from '@consilium/shared';

export interface FollowUpSource {
  documentId: string;
  documentTitle: string;
  followUps: Extraction['followUps'] | null;
}

/** No text of the document in it: it outlives the document. */
const keyOf = (documentId: string, dueOn: string, text: string) =>
  `fu:${documentId}:${createHash('sha256')
    .update(`${dueOn} ${text}`)
    .digest('hex')
    .slice(0, 16)}`;

/**
 * Check-ups that documents ask for and the user has not answered yet. Only
 * ones with a date to come; an uncertain reading is not offered.
 */
export function suggestReminders(
  sources: readonly FollowUpSource[],
  dismissed: readonly string[],
  today: string,
): ReminderSuggestionDto[] {
  const refused = new Set(dismissed);
  return sources
    .flatMap(({ documentId, documentTitle, followUps }) =>
      (followUps ?? []).flatMap(({ text, dueDate, page, confidence }) => {
        if (!dueDate || dueDate < today || confidence === 'low') return [];
        const key = keyOf(documentId, dueDate, text);
        if (refused.has(key)) return [];
        refused.add(key);
        return {
          key,
          title: text.trim().replace(/\.$/, '').slice(0, 200),
          dueOn: dueDate,
          page,
          documentId,
          documentTitle,
        };
      }),
    )
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn));
}
