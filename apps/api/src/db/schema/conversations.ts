import type {
  AnswerBody,
  AnswerPart,
  AnswerStep,
  ConsultMode,
  FailureKind,
  MeasurementKind,
  ReviewChange,
  UrgentKind,
} from '@consilium/shared';
import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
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

export const conversations = pgTable(
  'conversations',
  {
    id: id(),
    userId: userId(),
    /** The start of the first question. */
    title: text('title').notNull(),
    /** single: one specialist answers; consilium: the router picks up to three. */
    mode: text('mode').$type<ConsultMode>().notNull(),
    specialistId: text('specialist_id'),
    ...timestamps(),
  },
  (t) => [index('conversations_user_updated_idx').on(t.userId, t.updatedAt)],
);

/** A question (role user) or the answer to it (role assistant). */
export const messages = pgTable(
  'messages',
  {
    id: id(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    userId: userId(),
    role: text('role').$type<'user' | 'assistant'>().notNull(),
    /** Questions only: is there an answer yet. */
    status: text('status').$type<'running' | 'answered' | 'failed'>(),
    /** Questions only: why the last run failed. */
    failure: text('failure').$type<FailureKind>(),
    /** When the current run began; a run cut off by a restart goes stale. */
    startedAt: timestamp('started_at', { withTimezone: true }),
    urgent: text('urgent').$type<UrgentKind>(),
    /** Answers only: the question answered. */
    questionId: uuid('question_id').references((): AnyPgColumn => messages.id, {
      onDelete: 'cascade',
    }),
    /** The question; for an answer its lead, the rest is in `answer`. */
    content: text('content').notNull(),
    agentId: text('agent_id'),
    answer: jsonb('answer').$type<AnswerBody>(),
    steps: jsonb('steps').$type<AnswerStep[]>(),
    /** What each specialist of a consilium said. */
    parts: jsonb('parts').$type<AnswerPart[]>(),
    /** What the safety check changed. */
    review: jsonb('review').$type<ReviewChange[]>(),
    durationMs: integer('duration_ms'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('messages_conversation_created_idx').on(
      t.conversationId,
      t.createdAt,
    ),
    index('messages_user_idx').on(t.userId),
    uniqueIndex('messages_question_key').on(t.questionId),
    check('messages_role_check', sql`${t.role} in ('user', 'assistant')`),
  ],
);

/**
 * Sources of an answer, numbered. A table rather than JSON, so deleting a
 * document removes its quotes from every answer by foreign key.
 */
export const messageCitations = pgTable(
  'message_citations',
  {
    messageId: uuid('message_id')
      .notNull()
      .references(() => messages.id, { onDelete: 'cascade' }),
    ref: integer('ref').notNull(),
    userId: userId(),
    documentId: uuid('document_id').references(() => documents.id, {
      onDelete: 'cascade',
    }),
    pageNo: integer('page_no'),
    quote: text('quote'),
    /** Instead of a document: home measurements of a period, never copied. */
    measurementKind: text('measurement_kind').$type<MeasurementKind>(),
    periodFrom: timestamp('period_from', { withTimezone: true }),
    periodTo: timestamp('period_to', { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.messageId, t.ref] }),
    index('message_citations_document_idx').on(t.documentId),
    check(
      'message_citations_source_check',
      sql`(${t.documentId} is not null and ${t.pageNo} is not null and ${t.quote} is not null and ${t.measurementKind} is null)
        or (${t.documentId} is null and ${t.quote} is null and ${t.measurementKind} is not null and ${t.periodFrom} is not null and ${t.periodTo} is not null)`,
    ),
  ],
);

/** Questions per day; separate, so deleting a conversation frees nothing. */
export const dailyUsage = pgTable(
  'daily_usage',
  {
    userId: userId(),
    day: date('day', { mode: 'string' }).notNull(),
    questions: integer('questions').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

export type ConversationRow = typeof conversations.$inferSelect;
export type MessageRow = typeof messages.$inferSelect;
