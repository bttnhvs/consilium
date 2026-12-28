import type { AiProvider } from '@consilium/shared';
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  integer,
  pgTable,
  text,
  timestamp,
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
    /**
     * When the user agreed that document content is sent to the AI providers
     * (docs/ux/01-user-flows.md, Flow 1 step 2). Null: uploads stay disabled.
     */
    aiConsentAt: timestamp('ai_consent_at', { withTimezone: true }),
    /**
     * The provider the consent was given for. It counts only while that
     * provider is configured; null (older rows) means ask again.
     */
    aiConsentProvider: text('ai_consent_provider').$type<AiProvider>(),
    /** Which consent text was accepted (AI_CONSENT_VERSION). */
    aiConsentVersion: integer('ai_consent_version'),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex('users_email_lower_key').on(sql`lower(${t.email})`),
    check('users_locale_check', sql`${t.locale} in ('hu', 'en')`),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
