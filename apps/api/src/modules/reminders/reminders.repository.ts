import { Inject, Injectable } from '@nestjs/common';
import type { ReminderInput } from '@consilium/shared';
import { and, asc, desc, eq, isNotNull, isNull, lte, sql } from 'drizzle-orm';
import { DB, type Database } from '../../db/database.module';
import { documents, type ReminderRow, reminders } from '../../db/schema';
import type { FollowUpSource } from './suggest-reminders';

const DONE_LISTED = 50;
const documentTitle = sql<string>`coalesce(${documents.title}, ${documents.originalName})`;

@Injectable()
export class RemindersRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async list(
    userId: string,
    state: 'open' | 'done',
  ): Promise<{ reminder: ReminderRow; sourceTitle: string | null }[]> {
    const query = this.db
      .select({
        reminder: reminders,
        sourceTitle: sql<string | null>`${documentTitle}`,
      })
      .from(reminders)
      .leftJoin(
        documents,
        and(
          eq(documents.id, reminders.sourceDocumentId),
          eq(documents.userId, userId),
        ),
      );
    return state === 'open'
      ? query
          .where(and(eq(reminders.userId, userId), isNull(reminders.doneOn)))
          .orderBy(asc(reminders.dueOn), asc(reminders.createdAt))
      : query
          .where(and(eq(reminders.userId, userId), isNotNull(reminders.doneOn)))
          .orderBy(desc(reminders.doneOn), desc(reminders.updatedAt))
          .limit(DONE_LISTED);
  }

  /** Open ones due on or before a day. */
  async dueUntil(
    userId: string,
    day: string,
  ): Promise<{ title: string; dueOn: string }[]> {
    return this.db
      .select({ title: reminders.title, dueOn: reminders.dueOn })
      .from(reminders)
      .where(
        and(
          eq(reminders.userId, userId),
          isNull(reminders.doneOn),
          lte(reminders.dueOn, day),
        ),
      )
      .orderBy(asc(reminders.dueOn));
  }

  async followUps(userId: string): Promise<FollowUpSource[]> {
    return this.db
      .select({
        documentId: documents.id,
        documentTitle,
        followUps: sql<
          FollowUpSource['followUps']
        >`${documents.extraction}->'followUps'`,
      })
      .from(documents)
      .where(
        and(
          eq(documents.userId, userId),
          eq(documents.status, 'ready'),
          isNotNull(documents.extraction),
        ),
      );
  }

  async add(userId: string, input: ReminderInput): Promise<void> {
    await this.db.insert(reminders).values({ ...input, userId });
  }

  async update(
    userId: string,
    id: string,
    input: ReminderInput,
  ): Promise<{ id: string } | undefined> {
    const [row] = await this.db
      .update(reminders)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(reminders.userId, userId), eq(reminders.id, id)))
      .returning({ id: reminders.id });
    return row;
  }

  async delete(
    userId: string,
    id: string,
  ): Promise<{ id: string } | undefined> {
    const [row] = await this.db
      .delete(reminders)
      .where(and(eq(reminders.userId, userId), eq(reminders.id, id)))
      .returning({ id: reminders.id });
    return row;
  }

  /**
   * Closes an open reminder and adds the next occasion in one step. Done
   * twice (a double tap, a retry) it changes nothing. False: no such row.
   */
  async complete(
    userId: string,
    id: string,
    doneOn: string,
    nextDate: (repeatMonths: number) => string,
  ): Promise<boolean> {
    const own = and(eq(reminders.userId, userId), eq(reminders.id, id));
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(reminders)
        .set({ doneOn, updatedAt: new Date() })
        .where(and(own, isNull(reminders.doneOn)))
        .returning();
      if (!row) {
        const rows = await tx
          .select({ id: reminders.id })
          .from(reminders)
          .where(own);
        return rows.length > 0;
      }
      if (row.repeatMonths > 0) {
        const { kind, title, note, repeatMonths, sourceDocumentId } = row;
        await tx.insert(reminders).values({
          userId,
          kind,
          title,
          note,
          repeatMonths,
          sourceDocumentId,
          dueOn: nextDate(repeatMonths),
        });
      }
      return true;
    });
  }
}
