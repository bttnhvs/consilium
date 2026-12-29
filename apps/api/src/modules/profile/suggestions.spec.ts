import {
  type SuggestionSource,
  diagnosisKey,
  suggestConditions,
  suggestMedications,
} from './suggestions';

const source = (
  documentId: string,
  name: string,
  icd10: string | null,
  confidence: 'high' | 'low' = 'high',
): SuggestionSource => ({
  documentId,
  documentTitle: 'Zárójelentés',
  documentDate: '2026-06-03',
  diagnoses: [{ name, icd10, page: 1, confidence }],
  medications: [],
});

describe('suggestConditions', () => {
  it('offers a diagnosis once, from the first (newest) document', () => {
    const result = suggestConditions(
      [
        source('new', 'Kéztőalagút-szindróma', 'G56.0'),
        source('old', 'Carpalis alagút szindróma', 'G5600'),
      ],
      [],
      [],
    );
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ documentId: 'new', key: 'icd:G560' });
  });

  it('skips what is in the profile or was refused', () => {
    const sources = [source('d', 'Vashiány', 'E61.1')];
    expect(
      suggestConditions(sources, [{ name: 'vashiány ', icd10Code: null }], []),
    ).toEqual([]);
    expect(
      suggestConditions(sources, [{ name: 'Más', icd10Code: 'E6110' }], []),
    ).toEqual([]);
    expect(
      suggestConditions(sources, [], [diagnosisKey('Vashiány', 'E61.1')]),
    ).toEqual([]);
  });

  it('does not offer an uncertain reading', () => {
    expect(
      suggestConditions([source('d', 'Valami', null, 'low')], [], []),
    ).toEqual([]);
  });
});

it('offers a medication once, unless it is known, refused or uncertain', () => {
  const medication = (
    name: string,
    confidence: 'high' | 'low' = 'high',
  ): SuggestionSource => ({
    ...source('d', 'x', null),
    medications: [{ name, dose: null, schedule: null, page: 1, confidence }],
  });
  const names = (known: string[], dismissed: string[]) =>
    suggestMedications(
      [
        medication('Minta tabletta'),
        medication('minta  tabletta'),
        medication('D-vitamin'),
        medication('Olvashatatlan', 'low'),
      ],
      known.map((name) => ({ name })),
      dismissed,
    ).map(({ name }) => name);
  expect(names([], [])).toEqual(['Minta tabletta', 'D-vitamin']);
  expect(names(['MINTA TABLETTA'], [])).toEqual(['D-vitamin']);
  expect(names([], ['med:name:d-vitamin'])).toEqual(['Minta tabletta']);
});
