import * as z from 'zod/mini';

// ---------------------------------------------------------------------------
// Enumerations (docs/ARCHITECTURE.md, Adatmodell)
// ---------------------------------------------------------------------------

export const docTypes = [
  'lab',
  'discharge_summary',
  'outpatient_note',
  'imaging_report',
  'imaging_image',
  'prescription',
  'referral',
  'vaccination',
  'invoice',
  'other',
] as const;
export const docTypeSchema = z.enum(docTypes);
export type DocType = z.infer<typeof docTypeSchema>;

/**
 * Medical specialty of a document. Matches the specialty colours in
 * docs/ux/03-design-system.md (sp-* tokens) where one exists.
 */
export const specialties = [
  'general_practice',
  'laboratory',
  'dietetics',
  'cardiology',
  'radiology',
  'dermatology',
  'hand_surgery',
  'pharmacy',
  'physiotherapy',
  'other',
] as const;
export const specialtySchema = z.enum(specialties);
export type Specialty = z.infer<typeof specialtySchema>;

export const documentStatuses = [
  'uploaded',
  'processing',
  'ready',
  'failed',
] as const;
export const documentStatusSchema = z.enum(documentStatuses);
export type DocumentStatus = z.infer<typeof documentStatusSchema>;

/** Shown in the list row while processing ("Átírás: 1/2 oldal"). */
export const processingSteps = [
  'queued',
  'transcribing',
  'extracting',
  'indexing',
] as const;
export const processingStepSchema = z.enum(processingSteps);
export type ProcessingStep = z.infer<typeof processingStepSchema>;

/** Why processing failed; the UI translates the code into what to do. */
export const failureCodes = [
  'unreadable',
  'unsupported_content',
  'too_many_pages',
  'ai_unavailable',
  'consent_required',
  'internal_error',
] as const;
export const failureCodeSchema = z.enum(failureCodes);
export type FailureCode = z.infer<typeof failureCodeSchema>;

export const confidences = ['high', 'medium', 'low'] as const;
export const confidenceSchema = z.enum(confidences);
export type Confidence = z.infer<typeof confidenceSchema>;

// ---------------------------------------------------------------------------
// Upload limits (docs/ux/01-user-flows.md, Flow 2)
// ---------------------------------------------------------------------------

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
export const MAX_PHOTOS_PER_DOCUMENT = 20;
export const MAX_PAGES_PER_DOCUMENT = 40;
export const ACCEPTED_UPLOAD_MIME = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/heic',
  'image/heif',
] as const;

// ---------------------------------------------------------------------------
// Structured extraction (machine output, validated before it is stored)
// ---------------------------------------------------------------------------

/** One extracted value with where it was read and how sure the model is. */
function located<T extends z.ZodMiniType>(value: T) {
  return z.object({
    value: z.nullable(value),
    page: z.nullable(z.int().check(z.minimum(1))),
    confidence: confidenceSchema,
  });
}

/** ISO calendar date, e.g. 2026-10-14. */
export const isoDateSchema = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/));

export const extractedDiagnosisSchema = z.object({
  name: z.string(),
  icd10: z.nullable(z.string()),
  page: z.nullable(z.int()),
  confidence: confidenceSchema,
});

export const extractedMedicationSchema = z.object({
  name: z.string(),
  dose: z.nullable(z.string()),
  schedule: z.nullable(z.string()),
  page: z.nullable(z.int()),
  confidence: confidenceSchema,
});

export const labFlags = ['low', 'high', 'normal', 'abnormal'] as const;

export const extractedLabValueSchema = z.object({
  name: z.string(),
  valueNum: z.nullable(z.number()),
  valueText: z.nullable(z.string()),
  unit: z.nullable(z.string()),
  refLow: z.nullable(z.number()),
  refHigh: z.nullable(z.number()),
  flag: z.nullable(z.enum(labFlags)),
  page: z.nullable(z.int()),
  confidence: confidenceSchema,
});

export const extractedFollowUpSchema = z.object({
  text: z.string(),
  dueDate: z.nullable(isoDateSchema),
  page: z.nullable(z.int()),
  confidence: confidenceSchema,
});

export const extractionSchema = z.object({
  docType: located(docTypeSchema),
  title: located(z.string()),
  documentDate: located(isoDateSchema),
  institution: located(z.string()),
  doctor: located(z.string()),
  specialty: located(specialtySchema),
  language: located(z.string()),
  diagnoses: z.array(extractedDiagnosisSchema),
  medications: z.array(extractedMedicationSchema),
  labValues: z.array(extractedLabValueSchema),
  followUps: z.array(extractedFollowUpSchema),
  /** 3–5 plain-language sentences. */
  summary: z.string(),
});
export type Extraction = z.infer<typeof extractionSchema>;

// ---------------------------------------------------------------------------
// Manual corrections: stored apart from the machine output and always win
// ---------------------------------------------------------------------------

/** Scalar fields the user can correct ("Javítás"). */
export const editableFields = [
  'title',
  'docType',
  'documentDate',
  'institution',
  'doctor',
  'specialty',
] as const;
export type EditableField = (typeof editableFields)[number];

export const documentPatchSchema = z.object({
  title: z.optional(
    z.string().check(z.trim(), z.minLength(1), z.maxLength(200)),
  ),
  docType: z.optional(docTypeSchema),
  documentDate: z.optional(z.nullable(isoDateSchema)),
  institution: z.optional(
    z.nullable(z.string().check(z.trim(), z.maxLength(200))),
  ),
  doctor: z.optional(z.nullable(z.string().check(z.trim(), z.maxLength(200)))),
  specialty: z.optional(z.nullable(specialtySchema)),
});
export type DocumentPatch = z.infer<typeof documentPatchSchema>;

/** user_overrides column: the corrected value and when it was set. */
export type DocumentOverrides = Partial<
  Record<EditableField, { value: string | null; editedAt: string }>
>;

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------

export interface DocumentFieldDto<T = string> {
  value: T | null;
  page: number | null;
  confidence: Confidence | null;
  /** True when the value comes from the user's correction. */
  edited: boolean;
}

export interface DocumentListItemDto {
  id: string;
  title: string;
  originalName: string;
  docType: DocType | null;
  specialty: Specialty | null;
  documentDate: string | null;
  institution: string | null;
  status: DocumentStatus;
  processingStep: ProcessingStep | null;
  processedPages: number;
  pageCount: number | null;
  failureCode: FailureCode | null;
  /** At least one low-confidence field the user has not corrected. */
  needsCheck: boolean;
  createdAt: string;
}

export interface DocumentDetailDto extends DocumentListItemDto {
  fields: Record<EditableField, DocumentFieldDto> & {
    language: DocumentFieldDto;
  };
  summary: string | null;
  diagnoses: Extraction['diagnoses'];
  medications: Extraction['medications'];
  labValues: Extraction['labValues'];
  followUps: Extraction['followUps'];
  /** Null until the user asks for one. */
  explanation: DocumentExplanation | null;
  processedAt: string | null;
}

/** The document in plain language, made on request and then stored. */
export interface DocumentExplanation {
  paragraphs: string[];
  /** Technical terms that are in the document, with their meaning. */
  terms: { term: string; meaning: string }[];
}

export interface DocumentListDto {
  items: DocumentListItemDto[];
  /** Counts per type for the filter chips, over all of the user's documents. */
  countsByType: Partial<Record<DocType, number>>;
  total: number;
  oldestDate: string | null;
}

export const documentListQuerySchema = z.object({
  type: z.optional(docTypeSchema),
});
export type DocumentListQuery = z.infer<typeof documentListQuerySchema>;

/** Short-lived link to the decrypted original. */
export interface DocumentFileDto {
  url: string;
  expiresAt: string;
}

/** SSE payload on GET /documents/events. */
export interface DocumentStatusEvent {
  documentId: string;
  status: DocumentStatus;
  processingStep: ProcessingStep | null;
  processedPages: number;
  pageCount: number | null;
  failureCode: FailureCode | null;
}
