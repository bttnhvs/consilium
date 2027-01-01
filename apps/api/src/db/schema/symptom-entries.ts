import type { SymptomSeverity } from '@consilium/shared';
import { date, index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { id, timestamps } from './columns';
import { users } from './users';

/** The symptom diary, in the user's own words. */
export const symptomEntries = pgTable(
  'symptom_entries',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    date: date('entry_date').notNull(),
    text: text('text').notNull(),
    severity: text('severity').$type<SymptomSeverity>().notNull(),
    tags: text('tags').array().notNull(),
    ...timestamps(),
  },
  (t) => [index('symptom_entries_user_idx').on(t.userId, t.date)],
);

export type SymptomEntryRow = typeof symptomEntries.$inferSelect;
