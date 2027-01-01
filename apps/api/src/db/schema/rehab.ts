import { sql } from 'drizzle-orm';
import {
  date,
  index,
  integer,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { id, timestamps } from './columns';
import { documents } from './documents';
import { users } from './users';

const userId = () =>
  uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' });

/** What the user was told to do; the app suggests no exercise. */
export const rehabPlans = pgTable(
  'rehab_plans',
  {
    id: id(),
    userId: userId(),
    title: text('title').notNull(),
    startedOn: date('started_on').notNull(),
    endedOn: date('ended_on'),
    note: text('note'),
    sourceDocumentId: uuid('source_document_id').references(
      () => documents.id,
      { onDelete: 'set null' },
    ),
    ...timestamps(),
  },
  (t) => [
    index('rehab_plans_user_idx').on(t.userId),
    uniqueIndex('rehab_plans_one_running_key')
      .on(t.userId)
      .where(sql`${t.endedOn} is null`),
  ],
);

export const rehabExercises = pgTable(
  'rehab_exercises',
  {
    id: id(),
    userId: userId(),
    planId: uuid('plan_id')
      .notNull()
      .references(() => rehabPlans.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    amount: text('amount').notNull(),
    timesPerDay: integer('times_per_day').notNull(),
    instructions: text('instructions'),
    /** Taken off the plan; what was done of it still counts. */
    endedOn: date('ended_on'),
    ...timestamps(),
  },
  (t) => [
    index('rehab_exercises_user_idx').on(t.userId),
    index('rehab_exercises_plan_idx').on(t.planId),
  ],
);

/** How many times an exercise was done on a day. */
export const rehabLog = pgTable(
  'rehab_log',
  {
    id: id(),
    userId: userId(),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => rehabExercises.id, { onDelete: 'cascade' }),
    day: date('day').notNull(),
    times: integer('times').notNull(),
    ...timestamps(),
  },
  (t) => [
    index('rehab_log_user_idx').on(t.userId, t.day),
    uniqueIndex('rehab_log_exercise_day_key').on(t.exerciseId, t.day),
  ],
);

export type RehabPlanRow = typeof rehabPlans.$inferSelect;
export type RehabExerciseRow = typeof rehabExercises.$inferSelect;
