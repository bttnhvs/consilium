import type {
  DigestData,
  InsightStatus,
  LabInsightData,
} from '@consilium/shared';
import { jsonb, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { id, timestamps } from './columns';
import { documents } from './documents';
import { users } from './users';

/**
 * What the app noticed, calculated by code. Only numbers are stored; the
 * client writes the sentence in the user's language.
 */
export const insights = pgTable(
  'insights',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: text('kind').$type<'labs' | 'digest'>().notNull(),
    /** "labs:<document id>", "week:<monday>": a repeated job adds nothing. */
    dedupeKey: text('dedupe_key').notNull(),
    data: jsonb('data').$type<LabInsightData | DigestData>().notNull(),
    documentId: uuid('document_id').references(() => documents.id, {
      onDelete: 'cascade',
    }),
    status: text('status').$type<InsightStatus>().notNull().default('new'),
    ...timestamps(),
  },
  (t) => [uniqueIndex('insights_user_dedupe_key').on(t.userId, t.dedupeKey)],
);

export type InsightRow = typeof insights.$inferSelect;
