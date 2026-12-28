import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { conversations, messages } from './conversations';
import { documents } from './documents';
import { id } from './columns';
import { users } from './users';

/**
 * One row per model call (CLAUDE.md): which agent, which model, tokens,
 * duration, status. Never prompts, document text or model output.
 * Deleting a conversation keeps the row, without its ids.
 */
export const agentRuns = pgTable(
  'agent_runs',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    conversationId: uuid('conversation_id').references(() => conversations.id, {
      onDelete: 'set null',
    }),
    messageId: uuid('message_id').references(() => messages.id, {
      onDelete: 'set null',
    }),
    documentId: uuid('document_id').references(() => documents.id, {
      onDelete: 'set null',
    }),
    /** e.g. "ingestion.transcribe", "ingestion.extract", later "dietitian". */
    agentId: text('agent_id').notNull(),
    model: text('model').notNull(),
    status: text('status').$type<'ok' | 'error'>().notNull(),
    inputTokens: integer('input_tokens').notNull().default(0),
    outputTokens: integer('output_tokens').notNull().default(0),
    cacheReadTokens: integer('cache_read_tokens').notNull().default(0),
    cacheWriteTokens: integer('cache_write_tokens').notNull().default(0),
    durationMs: integer('duration_ms').notNull(),
    /** Tool names only, never their arguments. */
    toolCalls: jsonb('tool_calls').$type<string[]>(),
    /** Error class or API error type only, never content. */
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('agent_runs_user_created_idx').on(t.userId, t.createdAt),
    index('agent_runs_document_idx').on(t.documentId),
    check('agent_runs_status_check', sql`${t.status} in ('ok', 'error')`),
  ],
);

export type AgentRunRow = typeof agentRuns.$inferSelect;
export type NewAgentRunRow = typeof agentRuns.$inferInsert;
