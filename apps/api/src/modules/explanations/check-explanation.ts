import type { DocumentExplanation } from '@consilium/shared';
import { valuesAreQuoted } from '../../agents/answer/measured-values';
import { hasMedicationAdvice } from '../../agents/safety/medication-advice';
import { fold } from '../search/query-words';
import { plainText } from '../search/snippet';

/**
 * Leaves out what cannot be shown: values that are not on the document,
 * medication advice, and terms the document does not contain.
 */
export function checkExplanation(
  { paragraphs, terms }: DocumentExplanation,
  documentText: string,
): { explanation: DocumentExplanation; problems: string[] } {
  const plain = plainText(documentText);
  const folded = fold(plain).replace(/\s+/g, ' ');
  const problems: string[] = [];
  const allowed = (name: string, text: string): boolean => {
    if (hasMedicationAdvice(text)) {
      problems.push(`${name} tells the user what to do with a medication.`);
      return false;
    }
    if (!valuesAreQuoted(text, [plain])) {
      problems.push(`${name} has a value that is not on the document.`);
      return false;
    }
    return true;
  };
  return {
    explanation: {
      paragraphs: paragraphs
        .map((text) => text.trim())
        .filter(
          (text, i) => text !== '' && allowed(`Paragraph ${i + 1}`, text),
        ),
      terms: terms.filter(({ term, meaning }) => {
        const needle = fold(term).replace(/\s+/g, ' ').trim();
        return (
          needle !== '' &&
          folded.includes(needle) &&
          !hasMedicationAdvice(meaning)
        );
      }),
    },
    problems,
  };
}
