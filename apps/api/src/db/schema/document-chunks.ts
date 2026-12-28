import { type SQL, sql } from 'drizzle-orm';
import {
  customType,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  vector,
} from 'drizzle-orm/pg-core';
import { id } from './columns';
import { documents } from './documents';
import { users } from './users';

/** Fixed by the column type; changing it needs a migration and a re-index. */
export const EMBEDDING_DIMENSIONS = 768;

const tsvector = customType<{ data: string }>({
  dataType: () => 'tsvector',
});

/**
 * The unit of search: a passage of one page. `tsv` holds Hungarian stems and
 * the plain unaccented words side by side, because the stemmer alone gives
 * "ferritin" and "ferritint" different stems. `embedding` stays null when no
 * embedding could be made (no consent, service down): the passage is then
 * found by words only, and a later job fills it in.
 */
export const documentChunks = pgTable(
  'document_chunks',
  {
    id: id(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    pageNo: integer('page_no').notNull(),
    /** Position within the document, from 0. */
    chunkNo: integer('chunk_no').notNull(),
    content: text('content').notNull(),
    embedding: vector('embedding', { dimensions: EMBEDDING_DIMENSIONS }),
    /** Vectors of different models cannot be compared, so queries match it. */
    embeddingModel: text('embedding_model'),
    tsv: tsvector('tsv')
      .notNull()
      .generatedAlwaysAs(
        (): SQL =>
          sql`to_tsvector('hungarian', ${documentChunks.content}) || to_tsvector('simple', f_unaccent(${documentChunks.content}))`,
      ),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('document_chunks_document_chunk_key').on(
      t.documentId,
      t.chunkNo,
    ),
    index('document_chunks_user_idx').on(t.userId),
    index('document_chunks_tsv_idx').using('gin', t.tsv),
    index('document_chunks_embedding_idx').using(
      'hnsw',
      t.embedding.op('vector_cosine_ops'),
    ),
  ],
);

export type DocumentChunkRow = typeof documentChunks.$inferSelect;
