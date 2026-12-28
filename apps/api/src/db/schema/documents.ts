import type {
  DocType,
  DocumentExplanation,
  DocumentOverrides,
  DocumentStatus,
  Extraction,
  FailureCode,
  ProcessingStep,
  Specialty,
} from '@consilium/shared';
import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { id, timestamps } from './columns';
import { users } from './users';

/**
 * One uploaded document. The file itself lives encrypted in object storage
 * (storage_key); photo sets are assembled into one PDF at upload.
 * Extracted fields are columns for filtering, the full machine output is in
 * `extraction`, and the user's corrections in `user_overrides` (they win).
 */
export const documents = pgTable(
  'documents',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title'),
    /** For display only until a title is extracted; never used in paths. */
    originalName: text('original_name').notNull(),
    docType: text('doc_type').$type<DocType>(),
    specialty: text('specialty').$type<Specialty>(),
    documentDate: date('document_date', { mode: 'string' }),
    institution: text('institution'),
    doctor: text('doctor'),
    language: text('language'),
    status: text('status')
      .$type<DocumentStatus>()
      .notNull()
      .default('uploaded'),
    processingStep: text('processing_step').$type<ProcessingStep>(),
    processedPages: integer('processed_pages').notNull().default(0),
    failureCode: text('failure_code').$type<FailureCode>(),
    storageKey: text('storage_key').notNull(),
    mime: text('mime').notNull(),
    sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull(),
    pageCount: integer('page_count'),
    sha256: text('sha256').notNull(),
    summary: text('summary'),
    extraction: jsonb('extraction').$type<Extraction>(),
    userOverrides: jsonb('user_overrides')
      .$type<DocumentOverrides>()
      .notNull()
      .default({}),
    /** Plain-language explanation; cleared when the document is read again. */
    explanation: jsonb('explanation').$type<DocumentExplanation>(),
    /** Lab dictionary version the lab_results rows were made with. */
    labsVersion: integer('labs_version'),
    processedAt: timestamp('processed_at', { withTimezone: true }),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex('documents_user_sha256_key').on(t.userId, t.sha256),
    index('documents_user_date_idx').on(t.userId, t.documentDate),
    index('documents_user_status_idx').on(t.userId, t.status),
    check(
      'documents_status_check',
      sql`${t.status} in ('uploaded', 'processing', 'ready', 'failed')`,
    ),
  ],
);

/** Transcribed text per page. user_id is repeated so every query can filter by it. */
export const documentPages = pgTable(
  'document_pages',
  {
    id: id(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    pageNo: integer('page_no').notNull(),
    /** Rendered page image, if one is stored (photos are already in the PDF). */
    imageKey: text('image_key'),
    text: text('text').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('document_pages_document_page_key').on(t.documentId, t.pageNo),
    index('document_pages_user_idx').on(t.userId),
  ],
);

export type DocumentRow = typeof documents.$inferSelect;
export type NewDocumentRow = typeof documents.$inferInsert;
export type DocumentPageRow = typeof documentPages.$inferSelect;
