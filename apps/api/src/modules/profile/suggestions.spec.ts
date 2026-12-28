import {
  type DiagnosisSource,
  diagnosisKey,
  suggestConditions,
} from './suggestions';

const source = (
  documentId: string,
  name: string,
  icd10: string | null,
  confidence: 'high' | 'low' = 'high',
): DiagnosisSource => ({
  documentId,
  documentTitle: 'Zárójelentés',
  documentDate: '2026-06-03',
  diagnoses: [{ name, icd10, page: 1, confidence }],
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
