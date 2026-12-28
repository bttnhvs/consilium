import type { Extraction } from '@consilium/shared';
import type { DocumentRow } from '../../db/schema';
import {
  effectiveField,
  needsCheck,
  toDetail,
  toListItem,
} from './documents.mapper';

const extraction: Extraction = {
  docType: { value: 'lab', page: 1, confidence: 'high' },
  title: { value: 'Laboratóriumi lelet', page: 1, confidence: 'high' },
  documentDate: { value: '2026-10-14', page: 1, confidence: 'high' },
  institution: { value: 'Példa Labor Kft.', page: 1, confidence: 'medium' },
  doctor: { value: 'Dr. Mnta Béla', page: 2, confidence: 'low' },
  specialty: { value: 'laboratory', page: 1, confidence: 'high' },
  language: { value: 'hu', page: null, confidence: 'high' },
  diagnoses: [],
  medications: [],
  labValues: [],
  followUps: [],
  summary: 'Kitalált összefoglaló.',
};

function row(overrides: Partial<DocumentRow> = {}): DocumentRow {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    userId: '00000000-0000-4000-8000-000000000002',
    title: 'Laboratóriumi lelet',
    originalName: 'IMG_0001.jpg',
    docType: 'lab',
    specialty: 'laboratory',
    documentDate: '2026-10-14',
    institution: 'Példa Labor Kft.',
    doctor: 'Dr. Mnta Béla',
    language: 'hu',
    status: 'ready',
    processingStep: null,
    processedPages: 2,
    failureCode: null,
    storageKey: 'users/u/documents/d/original.pdf',
    mime: 'application/pdf',
    sizeBytes: 1000,
    pageCount: 2,
    sha256: 'a'.repeat(64),
    summary: extraction.summary,
    extraction,
    userOverrides: {},
    explanation: null,
    labsVersion: null,
    processedAt: new Date('2026-11-29T10:00:00Z'),
    createdAt: new Date('2026-11-29T09:59:00Z'),
    updatedAt: new Date('2026-11-29T10:00:00Z'),
    ...overrides,
  };
}

describe('effectiveField', () => {
  it('returns the extracted value with page and confidence', () => {
    expect(effectiveField(row(), 'doctor')).toEqual({
      value: 'Dr. Mnta Béla',
      page: 2,
      confidence: 'low',
      edited: false,
    });
  });

  it('lets the user correction win and keeps the source page', () => {
    const corrected = row({
      userOverrides: {
        doctor: { value: 'Dr. Minta Béla', editedAt: '2026-11-29T10:05:00Z' },
      },
    });
    expect(effectiveField(corrected, 'doctor')).toEqual({
      value: 'Dr. Minta Béla',
      page: 2,
      confidence: null,
      edited: true,
    });
  });

  it('handles a document that is not extracted yet', () => {
    expect(effectiveField(row({ extraction: null }), 'title')).toEqual({
      value: null,
      page: null,
      confidence: null,
      edited: false,
    });
  });
});

describe('needsCheck', () => {
  it('is true while a low-confidence field is uncorrected', () => {
    expect(needsCheck(row())).toBe(true);
  });

  it('is false once the user corrected it', () => {
    expect(
      needsCheck(
        row({
          userOverrides: {
            doctor: {
              value: 'Dr. Minta Béla',
              editedAt: '2026-11-29T10:05:00Z',
            },
          },
        }),
      ),
    ).toBe(false);
  });

  it('is false while processing', () => {
    expect(needsCheck(row({ status: 'processing' }))).toBe(false);
  });
});

describe('DTOs', () => {
  it('falls back to the original name until a title exists', () => {
    expect(toListItem(row({ title: null })).title).toBe('IMG_0001.jpg');
  });

  it('never exposes storage keys or hashes', () => {
    const json = JSON.stringify(toDetail(row()));
    expect(json).not.toContain('storage');
    expect(json).not.toContain('a'.repeat(64));
  });
});
