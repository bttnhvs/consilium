import { date, index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { id, timestamps } from './columns';
import { users } from './users';

/** One spot of the body followed over time. */
export const photoSeries = pgTable(
  'photo_series',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    bodyArea: text('body_area').notNull(),
    ...timestamps(),
  },
  (t) => [index('photo_series_user_idx').on(t.userId)],
);

/** Encrypted in the storage; no AI provider ever gets one. */
export const photos = pgTable(
  'photos',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    seriesId: uuid('series_id')
      .notNull()
      .references(() => photoSeries.id, { onDelete: 'cascade' }),
    takenOn: date('taken_on').notNull(),
    note: text('note'),
    storageKey: text('storage_key').notNull(),
    thumbKey: text('thumb_key').notNull(),
    ...timestamps(),
  },
  (t) => [
    index('photos_user_idx').on(t.userId),
    index('photos_series_idx').on(t.seriesId, t.takenOn),
  ],
);

export type PhotoRow = typeof photos.$inferSelect;
