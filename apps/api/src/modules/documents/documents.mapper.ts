import {
  type Confidence,
  type DocumentDetailDto,
  type DocumentFieldDto,
  type DocumentListItemDto,
  type EditableField,
  editableFields,
  type Extraction,
} from '@consilium/shared';
import type { DocumentRow } from '../../db/schema';

type LocatedKey = EditableField | 'language';

/**
 * The value the user sees for one field: their correction if there is one,
 * otherwise the machine-extracted value with its page and confidence.
 */
export function effectiveField(
  row: Pick<DocumentRow, 'extraction' | 'userOverrides'>,
  field: LocatedKey,
): DocumentFieldDto {
  const override = field === 'language' ? undefined : row.userOverrides[field];
  const extracted = row.extraction?.[field] as
    Extraction[EditableField] | undefined;
  if (override) {
    return {
      value: override.value,
      page: extracted?.page ?? null,
      confidence: null,
      edited: true,
    };
  }
  return {
    value: (extracted?.value as string | null | undefined) ?? null,
    page: extracted?.page ?? null,
    confidence: (extracted?.confidence as Confidence | undefined) ?? null,
    edited: false,
  };
}

/** A low-confidence field nobody has checked yet ("Ellenőrizd az adatokat"). */
export function needsCheck(
  row: Pick<DocumentRow, 'extraction' | 'userOverrides' | 'status'>,
): boolean {
  if (row.status !== 'ready' || !row.extraction) {
    return false;
  }
  return editableFields.some((field) => {
    const f = effectiveField(row, field);
    return !f.edited && f.confidence === 'low';
  });
}

export function toListItem(row: DocumentRow): DocumentListItemDto {
  return {
    id: row.id,
    title: row.title ?? row.originalName,
    originalName: row.originalName,
    docType: row.docType,
    specialty: row.specialty,
    documentDate: row.documentDate,
    institution: row.institution,
    status: row.status,
    processingStep: row.processingStep,
    processedPages: row.processedPages,
    pageCount: row.pageCount,
    failureCode: row.failureCode,
    needsCheck: needsCheck(row),
    createdAt: row.createdAt.toISOString(),
  };
}

export function toDetail(row: DocumentRow): DocumentDetailDto {
  const fields = Object.fromEntries(
    [...editableFields, 'language' as const].map((field) => [
      field,
      effectiveField(row, field),
    ]),
  ) as DocumentDetailDto['fields'];
  return {
    ...toListItem(row),
    fields,
    summary: row.summary,
    diagnoses: row.extraction?.diagnoses ?? [],
    medications: row.extraction?.medications ?? [],
    labValues: row.extraction?.labValues ?? [],
    followUps: row.extraction?.followUps ?? [],
    explanation: row.explanation,
    processedAt: row.processedAt?.toISOString() ?? null,
  };
}
