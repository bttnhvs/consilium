import { boolean, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { id, timestamps } from './columns';
import { users } from './users';

/** What the user wants to ask the doctor next time. */
export const visitQuestions = pgTable(
  'visit_questions',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    fromConsult: boolean('from_consult').notNull(),
    ...timestamps(),
  },
  // Picked twice from an answer it is still one question.
  (t) => [
    uniqueIndex('visit_questions_user_text_key').on(
      t.userId,
      sql`md5(${t.text})`,
    ),
  ],
);
