import {
  documentPatchSchema,
  type Extraction,
  extractionSchema,
} from './documents';

/** Fictional lab report extraction. */
const sample: Extraction = {
  docType: { value: 'lab', page: 1, confidence: 'high' },
  title: { value: 'Laboratóriumi lelet', page: 1, confidence: 'high' },
  documentDate: { value: '2026-10-14', page: 1, confidence: 'high' },
  institution: { value: 'Példa Labor Kft.', page: 1, confidence: 'medium' },
  doctor: { value: 'Dr. Minta Béla', page: 2, confidence: 'low' },
  specialty: { value: 'laboratory', page: 1, confidence: 'high' },
  language: { value: 'hu', page: null, confidence: 'high' },
  diagnoses: [],
  medications: [],
  labValues: [
    {
      name: 'Ferritin',
      valueNum: 15,
      valueText: null,
      unit: 'µg/l',
      refLow: 15,
      refHigh: 150,
      flag: 'normal',
      page: 1,
      confidence: 'high',
    },
  ],
  followUps: [],
  summary: 'Kitalált összefoglaló.',
};

describe('extractionSchema', () => {
  it('accepts a complete extraction', () => {
    expect(extractionSchema.safeParse(sample).success).toBe(true);
  });

  it('rejects a non-ISO date and an unknown confidence', () => {
    const bad = {
      ...sample,
      documentDate: { value: '2026.10.14.', page: 1, confidence: 'high' },
      title: { value: 'x', page: 1, confidence: 'certain' },
    };
    const result = extractionSchema.safeParse(bad);
    expect(result.success).toBe(false);
    const paths = result.error?.issues.map((i) => i.path.join('.'));
    expect(paths).toEqual(
      expect.arrayContaining(['documentDate.value', 'title.confidence']),
    );
  });

  it('accepts null values for fields that are not on the document', () => {
    const withNulls = {
      ...sample,
      doctor: { value: null, page: null, confidence: 'low' },
    };
    expect(extractionSchema.safeParse(withNulls).success).toBe(true);
  });
});

describe('documentPatchSchema', () => {
  it('trims and accepts partial corrections', () => {
    expect(documentPatchSchema.parse({ doctor: '  Dr. Minta Béla ' })).toEqual({
      doctor: 'Dr. Minta Béla',
    });
  });

  it('rejects an empty title and an invalid type', () => {
    expect(documentPatchSchema.safeParse({ title: '   ' }).success).toBe(false);
    expect(documentPatchSchema.safeParse({ docType: 'poem' }).success).toBe(
      false,
    );
  });
});
