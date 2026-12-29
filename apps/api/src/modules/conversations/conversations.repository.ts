import { Inject, Injectable } from '@nestjs/common';
import type {
  AnswerBody,
  AnswerPart,
  AnswerStep,
  ConsultMode,
  FailureKind,
  ReviewChange,
  UrgentKind,
} from '@consilium/shared';
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  gte,
  inArray,
  lt,
  sql,
} from 'drizzle-orm';
import type { VerifiedCitation } from '../../agents/answer/citations';
import { DB, type Database } from '../../db/database.module';
import {
  type ConversationRow,
  conversations,
  dailyUsage,
  documents,
  messageCitations,
  type MessageRow,
  messages,
} from '../../db/schema';
import { dayOf } from './day';

export interface RunStart {
  conversationId: string;
  startedAt: Date;
  /** Calendar day the question counts for, YYYY-MM-DD. */
  day: string;
  dailyLimit: number;
}

export interface FinishedAnswer {
  agentId: string;
  body: AnswerBody;
  citations: VerifiedCitation[];
  steps: AnswerStep[];
  parts: AnswerPart[];
  review: ReviewChange[];
  urgent: UrgentKind | null;
  durationMs: number;
}

type NewCitation = Omit<
  typeof messageCitations.$inferInsert,
  'userId' | 'messageId'
>;

/** Why a question cannot start now. */
export type Refusal = 'busy' | 'limit' | 'not_found';

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

@Injectable()
export class ConversationsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async list(userId: string): Promise<ConversationRow[]> {
    return this.db
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.userId, userId),
          // One whose first question was refused has nothing to show.
          exists(
            this.db
              .select({ id: messages.id })
              .from(messages)
              .where(eq(messages.conversationId, conversations.id)),
          ),
        ),
      )
      .orderBy(desc(conversations.updatedAt));
  }

  async find(userId: string, id: string): Promise<ConversationRow | undefined> {
    const [row] = await this.db
      .select()
      .from(conversations)
      .where(and(eq(conversations.userId, userId), eq(conversations.id, id)));
    return row;
  }

  async create(
    userId: string,
    values: { title: string; mode: ConsultMode; specialistId: string | null },
  ): Promise<ConversationRow> {
    const [row] = await this.db
      .insert(conversations)
      .values({ ...values, userId })
      .returning();
    if (!row) {
      throw new Error('Insert returned no row');
    }
    return row;
  }

  async delete(userId: string, id: string): Promise<boolean> {
    const rows = await this.db
      .delete(conversations)
      .where(and(eq(conversations.userId, userId), eq(conversations.id, id)))
      .returning({ id: conversations.id });
    return rows.length > 0;
  }

  /** Questions and answers, oldest first. */
  async messages(
    userId: string,
    conversationId: string,
  ): Promise<MessageRow[]> {
    return this.db
      .select()
      .from(messages)
      .where(
        and(
          eq(messages.userId, userId),
          eq(messages.conversationId, conversationId),
        ),
      )
      .orderBy(asc(messages.createdAt), asc(messages.id));
  }

  /** Sources with the current data of their documents. */
  async citations(userId: string, messageIds: string[]) {
    if (messageIds.length === 0) {
      return [];
    }
    return this.db
      .select({
        messageId: messageCitations.messageId,
        ref: messageCitations.ref,
        page: messageCitations.pageNo,
        quote: messageCitations.quote,
        kind: messageCitations.measurementKind,
        from: messageCitations.periodFrom,
        to: messageCitations.periodTo,
        documentId: documents.id,
        title: documents.title,
        originalName: documents.originalName,
        docType: documents.docType,
        documentDate: documents.documentDate,
        institution: documents.institution,
      })
      .from(messageCitations)
      .leftJoin(
        documents,
        and(
          eq(documents.id, messageCitations.documentId),
          eq(documents.userId, userId),
        ),
      )
      .where(
        and(
          eq(messageCitations.userId, userId),
          inArray(messageCitations.messageId, messageIds),
        ),
      )
      .orderBy(asc(messageCitations.ref));
  }

  async usedToday(userId: string, day: string): Promise<number> {
    const [row] = await this.db
      .select({ questions: dailyUsage.questions })
      .from(dailyUsage)
      .where(and(eq(dailyUsage.userId, userId), eq(dailyUsage.day, day)));
    return row?.questions ?? 0;
  }

  /** Stores a question and counts it, unless the user has to wait. */
  async ask(
    userId: string,
    run: RunStart,
    question: { content: string; urgent: UrgentKind | null },
  ): Promise<MessageRow | Refusal> {
    return this.db.transaction(async (tx) => {
      const refusal = await this.reserve(tx, userId, run);
      if (refusal) {
        return refusal;
      }
      const [row] = await tx
        .insert(messages)
        .values({
          ...question,
          userId,
          conversationId: run.conversationId,
          role: 'user',
          status: 'running',
          startedAt: run.startedAt,
          createdAt: run.startedAt,
        })
        .returning();
      if (!row) {
        throw new Error('Insert returned no row');
      }
      await tx
        .update(conversations)
        .set({ updatedAt: run.startedAt })
        .where(
          and(
            eq(conversations.userId, userId),
            eq(conversations.id, run.conversationId),
          ),
        );
      return row;
    });
  }

  /** Runs a failed question again; it counts like a new one. */
  async retry(
    userId: string,
    run: RunStart,
    questionId: string,
  ): Promise<MessageRow | Refusal> {
    return this.db.transaction(async (tx) => {
      const refusal = await this.reserve(tx, userId, run);
      if (refusal) {
        return refusal;
      }
      const [row] = await tx
        .update(messages)
        .set({ status: 'running', failure: null, startedAt: run.startedAt })
        .where(
          and(
            eq(messages.userId, userId),
            eq(messages.conversationId, run.conversationId),
            eq(messages.id, questionId),
            eq(messages.status, 'failed'),
          ),
        )
        .returning();
      if (!row) {
        await this.refund(tx, userId, run.day);
        return 'not_found';
      }
      return row;
    });
  }

  /**
   * Saves the answer. False when the question is gone, or was given up and
   * maybe started again in the meantime.
   */
  async finish(
    userId: string,
    question: Pick<MessageRow, 'id' | 'conversationId' | 'startedAt'>,
    answer: FinishedAnswer,
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const [closed] = await tx
        .update(messages)
        .set({ status: 'answered', urgent: answer.urgent })
        .where(this.sameRun(userId, question))
        .returning({ id: messages.id });
      if (!closed) {
        return false;
      }
      const [message] = await tx
        .insert(messages)
        .values({
          userId,
          conversationId: question.conversationId,
          role: 'assistant',
          questionId: question.id,
          content: answer.body.lead ?? '',
          agentId: answer.agentId,
          answer: answer.body,
          steps: answer.steps,
          parts: answer.parts,
          review: answer.review,
          durationMs: answer.durationMs,
        })
        .returning({ id: messages.id });
      if (!message || answer.citations.length === 0) {
        return true;
      }
      const cited = [
        ...new Set(answer.citations.flatMap((c) => c.documentId ?? [])),
      ];
      // A document deleted during the run leaves a source without a quote,
      // the same as one deleted later. The lock holds off a delete until then.
      const present = new Set(
        (
          await tx
            .select({ id: documents.id })
            .from(documents)
            .where(
              and(eq(documents.userId, userId), inArray(documents.id, cited)),
            )
            .for('key share')
        ).map(({ id }) => id),
      );
      const rows = answer.citations.flatMap((c): NewCitation[] => {
        if (c.series) {
          // Only the period: the readings are looked up when it is shown.
          const { kind, from, to } = c.series;
          return [
            {
              ref: c.ref,
              measurementKind: kind,
              periodFrom: from,
              periodTo: to,
            },
          ];
        }
        const { ref, documentId, pageNo, quote } = c;
        return present.has(documentId)
          ? [{ ref, documentId, pageNo, quote }]
          : [];
      });
      if (rows.length > 0) {
        await tx
          .insert(messageCitations)
          .values(
            rows.map((row) => ({ ...row, userId, messageId: message.id })),
          );
      }
      return true;
    });
  }

  /** Marks a run as failed and gives the question back. */
  async fail(
    userId: string,
    question: Pick<MessageRow, 'id' | 'startedAt'>,
    day: string,
    failure: FailureKind,
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      const rows = await tx
        .update(messages)
        .set({ status: 'failed', failure })
        .where(this.sameRun(userId, question))
        .returning({ id: messages.id });
      if (rows.length > 0) {
        await this.refund(tx, userId, day);
      }
    });
  }

  /** Runs cut off by a restart: nobody will finish them. */
  async giveUpStale(
    userId: string,
    startedBefore: Date,
    today: string,
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      const rows = await tx
        .update(messages)
        .set({ status: 'failed' })
        .where(
          and(
            eq(messages.userId, userId),
            eq(messages.status, 'running'),
            lt(messages.startedAt, startedBefore),
          ),
        )
        .returning({ startedAt: messages.startedAt });
      for (const { startedAt } of rows) {
        // An earlier day needs no refund, its limit is over.
        if (startedAt && dayOf(startedAt) === today) {
          await this.refund(tx, userId, today);
        }
      }
    });
  }

  /**
   * Counts one question if the user may ask now. The row lock makes two
   * questions sent at once wait for each other.
   */
  private async reserve(
    tx: Transaction,
    userId: string,
    run: RunStart,
  ): Promise<Refusal | null> {
    const mine = and(
      eq(dailyUsage.userId, userId),
      eq(dailyUsage.day, run.day),
    );
    await tx
      .insert(dailyUsage)
      .values({ userId, day: run.day })
      .onConflictDoNothing();
    const [usage] = await tx
      .select()
      .from(dailyUsage)
      .where(mine)
      .for('update');
    const [running] = await tx
      .select({ count: count() })
      .from(messages)
      .where(and(eq(messages.userId, userId), eq(messages.status, 'running')));
    if ((running?.count ?? 0) > 0) {
      return 'busy';
    }
    if ((usage?.questions ?? 0) >= run.dailyLimit) {
      return 'limit';
    }
    await tx
      .update(dailyUsage)
      .set({ questions: sql`${dailyUsage.questions} + 1` })
      .where(mine);
    return null;
  }

  private async refund(
    tx: Transaction,
    userId: string,
    day: string,
  ): Promise<void> {
    await tx
      .update(dailyUsage)
      .set({ questions: sql`${dailyUsage.questions} - 1` })
      .where(
        and(
          eq(dailyUsage.userId, userId),
          eq(dailyUsage.day, day),
          gte(dailyUsage.questions, 1),
        ),
      );
  }

  private sameRun(
    userId: string,
    question: Pick<MessageRow, 'id' | 'startedAt'>,
  ) {
    return and(
      eq(messages.userId, userId),
      eq(messages.id, question.id),
      eq(messages.status, 'running'),
      question.startedAt
        ? eq(messages.startedAt, question.startedAt)
        : undefined,
    );
  }
}
