import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  pgTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { id, timestamps } from './columns';

export const users = pgTable(
  'users',
  {
    id: id(),
    /** Stored lower-cased; the expression index below enforces it anyway. */
    email: text('email').notNull(),
    /** argon2id hash in PHC string format. */
    passwordHash: text('password_hash').notNull(),
    locale: text('locale', { enum: ['hu', 'en'] })
      .notNull()
      .default('hu'),
    /** The demo user is read-only (Phase 8). */
    isDemo: boolean('is_demo').notNull().default(false),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex('users_email_lower_key').on(sql`lower(${t.email})`),
    check('users_locale_check', sql`${t.locale} in ('hu', 'en')`),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
