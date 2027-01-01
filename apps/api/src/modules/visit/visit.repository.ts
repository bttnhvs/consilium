import { Inject, Injectable } from '@nestjs/common';
import type { VisitQuestionDto, VisitQuestionInput } from '@consilium/shared';
import { and, asc, count, eq } from 'drizzle-orm';
import { DB, type Database } from '../../db/database.module';
import { visitQuestions } from '../../db/schema';

@Injectable()
export class VisitRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async questions(userId: string): Promise<VisitQuestionDto[]> {
    return this.db
      .select({
        id: visitQuestions.id,
        text: visitQuestions.text,
        fromConsult: visitQuestions.fromConsult,
      })
      .from(visitQuestions)
      .where(eq(visitQuestions.userId, userId))
      .orderBy(asc(visitQuestions.createdAt));
  }

  async count(userId: string): Promise<number> {
    const [row] = await this.db
      .select({ count: count() })
      .from(visitQuestions)
      .where(eq(visitQuestions.userId, userId));
    return row?.count ?? 0;
  }

  /** The same question twice is one. */
  async add(userId: string, input: VisitQuestionInput): Promise<void> {
    await this.db
      .insert(visitQuestions)
      .values({ ...input, userId })
      .onConflictDoNothing();
  }

  async delete(
    userId: string,
    id: string,
  ): Promise<{ id: string } | undefined> {
    const [row] = await this.db
      .delete(visitQuestions)
      .where(and(eq(visitQuestions.userId, userId), eq(visitQuestions.id, id)))
      .returning({ id: visitQuestions.id });
    return row;
  }
}
