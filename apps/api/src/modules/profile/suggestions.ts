import type { ConditionSuggestionDto, Extraction } from '@consilium/shared';

export interface DiagnosisSource {
  documentId: string;
  documentTitle: string;
  documentDate: string | null;
  diagnoses: Extraction['diagnoses'];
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
  sources: DiagnosisSource[],
  known: { name: string; icd10Code: string | null }[],
  dismissed: string[],
): ConditionSuggestionDto[] {
  const seen = new Set(dismissed);
  for (const { name, icd10Code } of known) {
    seen.add(nameKey(name));
    if (icd10Code) seen.add(codeKey(icd10Code));
  }
  const suggestions: ConditionSuggestionDto[] = [];
  for (const { diagnoses, ...document } of sources) {
    for (const { name, icd10, page, confidence } of diagnoses) {
      const key = diagnosisKey(name, icd10);
      if (confidence === 'low' || seen.has(key) || seen.has(nameKey(name))) {
        continue;
      }
      seen.add(key).add(nameKey(name));
      suggestions.push({ key, name, icd10Code: icd10, page, ...document });
    }
  }
  return suggestions;
}
