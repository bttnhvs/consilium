import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, isNotNull, sql } from 'drizzle-orm';
import { DB, type Database } from '../../db/database.module';
import { documents, labResults } from '../../db/schema';
import type { NormalizedLab } from './normalize-lab';

@Injectable()
export class LabsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Replaces a document's values in one transaction (safe to retry). */
  async replace(
    userId: string,
    documentId: string,
    version: number,
    values: NormalizedLab[],
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      const owned = await tx
        .update(documents)
        .set({ labsVersion: version })
        .where(and(eq(documents.userId, userId), eq(documents.id, documentId)))
        .returning({ id: documents.id });
      if (owned.length === 0) {
        return; // deleted in between
      }
      await tx
        .delete(labResults)
        .where(
          and(
            eq(labResults.userId, userId),
            eq(labResults.documentId, documentId),
          ),
        );
      if (values.length > 0) {
        await tx
          .insert(labResults)
          .values(values.map((value) => ({ ...value, userId, documentId })));
      }
    });
  }

  /**
   * Documents whose values were made with another dictionary version. Runs
   * across users: used only by the worker at start, never by a request.
   */
  async outdated(
    version: number,
  ): Promise<{ userId: string; documentId: string }[]> {
    return this.db
      .select({ userId: documents.userId, documentId: documents.id })
      .from(documents)
      .where(
        and(
          isNotNull(documents.extraction),
          sql`${documents.labsVersion} is distinct from ${version}`,
        ),
      );
  }

  /** Numeric values with their document, oldest first, undated last. */
  async numeric(userId: string, analyteKey?: string) {
    return this.db
      .select({
        result: labResults,
        title: documents.title,
        originalName: documents.originalName,
        institution: documents.institution,
        date: documents.documentDate,
      })
      .from(labResults)
      .innerJoin(documents, eq(documents.id, labResults.documentId))
      .where(
        and(
          eq(labResults.userId, userId),
          eq(documents.userId, userId),
          isNotNull(labResults.valueNum),
          analyteKey ? eq(labResults.analyteKey, analyteKey) : undefined,
        ),
      )
      .orderBy(
        sql`${documents.documentDate} asc nulls last`,
        asc(documents.createdAt),
        asc(labResults.position),
      );
  }
}

export type NumericLab = Awaited<ReturnType<LabsRepository['numeric']>>[number];
