import type {
  allergySeverities,
  bloodTypes,
  conditionStatuses,
  medicationKinds,
  sexes,
} from '@consilium/shared';
import { sql } from 'drizzle-orm';
import { date, index, integer, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { id, timestamps } from './columns';
import { documents } from './documents';
import { users } from './users';

const userId = () =>
  uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' });

/** One row per user, created when they first save something. */
export const healthProfiles = pgTable('health_profiles', {
  userId: userId().primaryKey(),
  birthDate: date('birth_date', { mode: 'string' }),
  sex: text('sex').$type<(typeof sexes)[number]>(),
  heightCm: integer('height_cm'),
  bloodType: text('blood_type').$type<(typeof bloodTypes)[number]>(),
  /** Diagnoses from documents the user does not want in the profile. */
  dismissedSuggestions: text('dismissed_suggestions')
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  ...timestamps(),
});

export const conditions = pgTable(
  'conditions',
  {
    id: id(),
    userId: userId(),
    name: text('name').notNull(),
    icd10Code: text('icd10_code'),
    status: text('status')
      .$type<(typeof conditionStatuses)[number]>()
      .notNull(),
    sinceYear: integer('since_year'),
    sourceDocumentId: uuid('source_document_id').references(
      () => documents.id,
      { onDelete: 'set null' },
    ),
    ...timestamps(),
  },
  (t) => [index('conditions_user_idx').on(t.userId)],
);

export const allergies = pgTable(
  'allergies',
  {
    id: id(),
    userId: userId(),
    substance: text('substance').notNull(),
    reaction: text('reaction'),
    severity: text('severity').$type<(typeof allergySeverities)[number]>(),
    ...timestamps(),
  },
  (t) => [index('allergies_user_idx').on(t.userId)],
);

/** Medicines and supplements, past ones too. */
export const medications = pgTable(
  'medications',
  {
    id: id(),
    userId: userId(),
    name: text('name').notNull(),
    kind: text('kind').$type<(typeof medicationKinds)[number]>().notNull(),
    activeIngredient: text('active_ingredient'),
    /** As the user or the document wrote it; never calculated with. */
    dose: text('dose'),
    schedule: text('schedule'),
    startDate: date('start_date', { mode: 'string' }),
    endDate: date('end_date', { mode: 'string' }),
    ...timestamps(),
  },
  (t) => [index('medications_user_idx').on(t.userId)],
);

export type HealthProfileRow = typeof healthProfiles.$inferSelect;
export type ConditionRow = typeof conditions.$inferSelect;
export type MedicationRow = typeof medications.$inferSelect;
export type AllergyRow = typeof allergies.$inferSelect;
