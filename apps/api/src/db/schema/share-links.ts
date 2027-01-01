import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { id, timestamps } from './columns';
import { users } from './users';

const at = (name: string) => timestamp(name, { withTimezone: true });

/** An expiring link to chosen documents. The token itself is not stored. */
export const shareLinks = pgTable(
  'share_links',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    label: text('label'),
    /** No foreign key: a deleted document just drops out of the link. */
    documentIds: uuid('document_ids').array().notNull(),
    expiresAt: at('expires_at').notNull(),
    revokedAt: at('revoked_at'),
    openedCount: integer('opened_count').notNull().default(0),
    lastOpenedAt: at('last_opened_at'),
    ...timestamps(),
  },
  (t) => [
    unique('share_links_token_unique').on(t.tokenHash),
    index('share_links_user_idx').on(t.userId),
  ],
);

export type ShareLinkRow = typeof shareLinks.$inferSelect;
export type NewShareLinkRow = typeof shareLinks.$inferInsert;
