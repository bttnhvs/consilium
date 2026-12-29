import type { MeasurementMetric, MeasurementSource } from '@consilium/shared';
import {
  doublePrecision,
  index,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { id, timestamps } from './columns';
import { users } from './users';

const userId = () =>
  uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' });

/** A CSV import, so it can be undone as a whole. The file is not stored. */
export const measurementImports = pgTable(
  'measurement_imports',
  {
    id: id(),
    userId: userId(),
    fileName: text('file_name').notNull(),
    ...timestamps(),
  },
  (t) => [index('measurement_imports_user_idx').on(t.userId)],
);

/**
 * One number per row. The rows of one reading (systolic, diastolic, pulse)
 * share `external_id` and `measured_at`.
 */
export const measurements = pgTable(
  'measurements',
  {
    id: id(),
    userId: userId(),
    metric: text('metric').$type<MeasurementMetric>().notNull(),
    /**
     * Null marks a synced reading the user deleted: the row stays so the next
     * sync does not bring it back. Every read filters on it.
     */
    value: doublePrecision('value'),
    unit: text('unit').notNull(),
    measuredAt: timestamp('measured_at', { withTimezone: true }).notNull(),
    source: text('source').$type<MeasurementSource>().notNull(),
    device: text('device'),
    externalId: text('external_id').notNull(),
    importId: uuid('import_id').references(() => measurementImports.id, {
      onDelete: 'cascade',
    }),
    ...timestamps(),
  },
  (t) => [
    unique('measurements_source_unique').on(
      t.userId,
      t.source,
      t.externalId,
      t.metric,
    ),
    index('measurements_series_idx').on(t.userId, t.metric, t.measuredAt),
    index('measurements_import_idx').on(t.importId),
  ],
);

/** A connected source. Health Connect needs no tokens: the phone reads it. */
export const deviceConnections = pgTable(
  'device_connections',
  {
    id: id(),
    userId: userId(),
    provider: text('provider').$type<'health_connect'>().notNull(),
    lastSyncAt: timestamp('last_sync_at', { withTimezone: true }).notNull(),
    ...timestamps(),
  },
  (t) => [
    unique('device_connections_provider_unique').on(t.userId, t.provider),
  ],
);

export type MeasurementRow = typeof measurements.$inferSelect;
