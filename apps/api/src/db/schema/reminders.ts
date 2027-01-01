import type { ReminderInput } from '@consilium/shared';
import { date, index, integer, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { id, timestamps } from './columns';
import { documents } from './documents';
import { users } from './users';

/** Check-ups and screenings the user entered or accepted. */
export const reminders = pgTable(
  'reminders',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: text('kind').$type<ReminderInput['kind']>().notNull(),
    title: text('title').notNull(),
    note: text('note'),
    dueOn: date('due_on').notNull(),
    repeatMonths: integer('repeat_months')
      .$type<ReminderInput['repeatMonths']>()
      .notNull(),
    /** Done ones stay; a repeating one gets a new row for the next date. */
    doneOn: date('done_on'),
    sourceDocumentId: uuid('source_document_id').references(
      () => documents.id,
      { onDelete: 'set null' },
    ),
    ...timestamps(),
  },
  (t) => [index('reminders_user_idx').on(t.userId, t.dueOn)],
);

export type ReminderRow = typeof reminders.$inferSelect;
