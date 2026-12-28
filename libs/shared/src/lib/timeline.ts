import type { DocType, Specialty } from './documents';

/** One entry; measurements and symptoms join with their own `kind` later. */
export interface TimelineDocumentDto {
  kind: 'document';
  documentId: string;
  /** YYYY-MM-DD; null when the document has no date yet. */
  date: string | null;
  title: string;
  docType: DocType | null;
  specialty: Specialty | null;
  institution: string | null;
  summary: string | null;
  /** Lab values outside the range printed on the document. */
  outOfRange: number;
}

/** GET /timeline: newest first, undated entries at the end. */
export interface TimelineDto {
  items: TimelineDocumentDto[];
}
