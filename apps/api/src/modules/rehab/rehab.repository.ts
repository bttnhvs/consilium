import { Inject, Injectable } from '@nestjs/common';
import type { RehabExerciseInput, RehabPlanInput } from '@consilium/shared';
import { and, asc, desc, eq, gte, isNull, sql } from 'drizzle-orm';
import { DB, type Database } from '../../db/database.module';
import {
  documents,
  type RehabExerciseRow,
  rehabExercises,
  rehabLog,
  type RehabPlanRow,
  rehabPlans,
} from '../../db/schema';

export interface RehabLogRow {
  exerciseId: string;
  day: string;
  times: number;
}

type Saved = { id: string } | undefined;

@Injectable()
export class RehabRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Latest first. */
  async plans(
    userId: string,
  ): Promise<{ plan: RehabPlanRow; sourceTitle: string | null }[]> {
    return this.db
      .select({
        plan: rehabPlans,
        sourceTitle: sql<
          string | null
        >`coalesce(${documents.title}, ${documents.originalName})`,
      })
      .from(rehabPlans)
      .leftJoin(
        documents,
        and(
          eq(documents.id, rehabPlans.sourceDocumentId),
          eq(documents.userId, userId),
        ),
      )
      .where(eq(rehabPlans.userId, userId))
      .orderBy(desc(rehabPlans.startedOn), desc(rehabPlans.createdAt));
  }

  /** Also the ones taken off: what was done of them still counts. */
  async exercises(userId: string, planId: string): Promise<RehabExerciseRow[]> {
    return this.db
      .select()
      .from(rehabExercises)
      .where(
        and(
          eq(rehabExercises.userId, userId),
          eq(rehabExercises.planId, planId),
        ),
      )
      .orderBy(asc(rehabExercises.createdAt));
  }

  async log(
    userId: string,
    planId: string,
    from: string,
  ): Promise<RehabLogRow[]> {
    return this.db
      .select({
        exerciseId: rehabLog.exerciseId,
        day: rehabLog.day,
        times: rehabLog.times,
      })
      .from(rehabLog)
      .innerJoin(rehabExercises, eq(rehabExercises.id, rehabLog.exerciseId))
      .where(
        and(
          eq(rehabLog.userId, userId),
          eq(rehabExercises.planId, planId),
          gte(rehabLog.day, from),
        ),
      );
  }

  /** Nothing when another plan is running. */
  async addPlan(userId: string, input: RehabPlanInput): Promise<Saved> {
    const [row] = await this.db
      .insert(rehabPlans)
      .values({ ...input, userId })
      .onConflictDoNothing()
      .returning({ id: rehabPlans.id });
    return row;
  }

  async updatePlan(
    userId: string,
    id: string,
    input: RehabPlanInput | { endedOn: string },
  ): Promise<Saved> {
    const [row] = await this.db
      .update(rehabPlans)
      .set(input)
      .where(
        and(
          eq(rehabPlans.userId, userId),
          eq(rehabPlans.id, id),
          isNull(rehabPlans.endedOn),
        ),
      )
      .returning({ id: rehabPlans.id });
    return row;
  }

  async deletePlan(userId: string, id: string): Promise<Saved> {
    const [row] = await this.db
      .delete(rehabPlans)
      .where(and(eq(rehabPlans.userId, userId), eq(rehabPlans.id, id)))
      .returning({ id: rehabPlans.id });
    return row;
  }

  async addExercise(
    userId: string,
    planId: string,
    input: RehabExerciseInput,
  ): Promise<void> {
    await this.db.insert(rehabExercises).values({ ...input, userId, planId });
  }

  async findExercise(
    userId: string,
    id: string,
  ): Promise<RehabExerciseRow | undefined> {
    const [row] = await this.db
      .select()
      .from(rehabExercises)
      .where(
        and(
          eq(rehabExercises.userId, userId),
          eq(rehabExercises.id, id),
          isNull(rehabExercises.endedOn),
        ),
      );
    return row;
  }

  async updateExercise(
    userId: string,
    id: string,
    input: RehabExerciseInput | { endedOn: string },
  ): Promise<Saved> {
    const [row] = await this.db
      .update(rehabExercises)
      .set(input)
      .where(
        and(
          eq(rehabExercises.userId, userId),
          eq(rehabExercises.id, id),
          isNull(rehabExercises.endedOn),
        ),
      )
      .returning({ id: rehabExercises.id });
    return row;
  }

  async setTimes(
    userId: string,
    { exerciseId, day, times }: RehabLogRow,
  ): Promise<void> {
    await this.db
      .insert(rehabLog)
      .values({ userId, exerciseId, day, times })
      .onConflictDoUpdate({
        target: [rehabLog.exerciseId, rehabLog.day],
        set: { times, updatedAt: new Date() },
      });
  }
}
