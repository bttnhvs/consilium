import type {
  ConditionSuggestionDto,
  Extraction,
  MedicationSuggestionDto,
} from '@consilium/shared';

export interface SuggestionSource {
  documentId: string;
  documentTitle: string;
  documentDate: string | null;
  diagnoses: Extraction['diagnoses'];
  medications: Extraction['medications'];
}

const nameKey = (name: string) =>
  `name:${name.trim().toLowerCase().replace(/\s+/g, ' ')}`;

/** "G56.0", "G5600" and "g56" + "0" printed differently are one code. */
const codeKey = (code: string) => {
  const plain = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  // Hungarian five-character codes pad with zeros: G5600 is G56.0.
  return `icd:${plain.length === 5 ? plain.replace(/0$/, '') : plain}`;
};

/** The same diagnosis on several documents has the same key. */
export function diagnosisKey(name: string, icd10: string | null): string {
  return icd10 ? codeKey(icd10) : nameKey(name);
}

/**
 * Diagnoses found on documents that the profile does not have and the user
 * has not refused; the most recent document wins. Uncertain readings are
 * not offered. Only ever a question: nothing is added without the user.
 */
export function suggestConditions(
  sources: SuggestionSource[],
  known: { name: string; icd10Code: string | null }[],
  dismissed: string[],
): ConditionSuggestionDto[] {
  const seen = new Set(dismissed);
  for (const { name, icd10Code } of known) {
    seen.add(nameKey(name));
    if (icd10Code) seen.add(codeKey(icd10Code));
  }
  const suggestions: ConditionSuggestionDto[] = [];
  for (const source of sources) {
    const { documentId, documentTitle, documentDate } = source;
    for (const { name, icd10, page, confidence } of source.diagnoses) {
      const key = diagnosisKey(name, icd10);
      if (confidence === 'low' || seen.has(key) || seen.has(nameKey(name))) {
        continue;
      }
      seen.add(key).add(nameKey(name));
      suggestions.push({
        kind: 'condition',
        key,
        name,
        icd10Code: icd10,
        page,
        documentId,
        documentTitle,
        documentDate,
      });
    }
  }
  return suggestions;
}

/** Ends short enough for the request that refuses it. */
export const medicationKey = (name: string) =>
  `med:${nameKey(name)}`.slice(0, 200);

/** The same for medications; past ones in the profile are known, too. */
export function suggestMedications(
  sources: SuggestionSource[],
  known: { name: string }[],
  dismissed: string[],
): MedicationSuggestionDto[] {
  const seen = new Set([
    ...dismissed,
    ...known.map(({ name }) => medicationKey(name)),
  ]);
  return sources.flatMap((source) => {
    const { documentId, documentTitle, documentDate } = source;
    return (source.medications ?? []).flatMap(
      ({ name, dose, schedule, page, confidence }) => {
        const key = medicationKey(name);
        if (confidence === 'low' || seen.has(key)) {
          return [];
        }
        seen.add(key);
        return {
          kind: 'medication' as const,
          key,
          name,
          dose,
          schedule,
          page,
          documentId,
          documentTitle,
          documentDate,
        };
      },
    );
  });
}
