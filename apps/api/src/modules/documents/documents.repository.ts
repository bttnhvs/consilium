import { Inject, Injectable } from '@nestjs/common';
import type { DocType, DocumentExplanation } from '@consilium/shared';
import { and, count, desc, eq, isNull, min, sql } from 'drizzle-orm';
import { DB, type Database } from '../../db/database.module';
import {
  type DocumentRow,
  documents,
  type NewDocumentRow,
} from '../../db/schema';

/** Every method takes userId and filters by it (CLAUDE.md). */
@Injectable()
export class DocumentsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async findById(userId: string, id: string): Promise<DocumentRow | undefined> {
    const [row] = await this.db
      .select()
      .from(documents)
      .where(and(eq(documents.userId, userId), eq(documents.id, id)))
      .limit(1);
    return row;
  }

  async findBySha256(
    userId: string,
    sha256: string,
  ): Promise<DocumentRow | undefined> {
    const [row] = await this.db
      .select()
      .from(documents)
      .where(and(eq(documents.userId, userId), eq(documents.sha256, sha256)))
      .limit(1);
    return row;
  }

  /** Newest first by document date, undated (still processing) on top. */
  async list(userId: string, type?: DocType): Promise<DocumentRow[]> {
    return this.db
      .select()
      .from(documents)
      .where(
        type
          ? and(eq(documents.userId, userId), eq(documents.docType, type))
          : eq(documents.userId, userId),
      )
      .orderBy(
        sql`${documents.documentDate} desc nulls first`,
        desc(documents.createdAt),
      );
  }

  async countsByType(
    userId: string,
  ): Promise<{ docType: DocType | null; count: number }[]> {
    return this.db
      .select({ docType: documents.docType, count: count() })
      .from(documents)
      .where(eq(documents.userId, userId))
      .groupBy(documents.docType);
  }

  async oldestDate(userId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ oldest: min(documents.documentDate) })
      .from(documents)
      .where(eq(documents.userId, userId));
    return row?.oldest ?? null;
  }

  async insert(
    values: NewDocumentRow & { userId: string },
  ): Promise<DocumentRow> {
    const [row] = await this.db.insert(documents).values(values).returning();
    if (!row) {
      throw new Error('Insert returned no row');
    }
    return row;
  }

  async update(
    userId: string,
    id: string,
    values: Partial<NewDocumentRow>,
  ): Promise<DocumentRow | undefined> {
    const [row] = await this.db
      .update(documents)
      .set({ ...values, updatedAt: new Date() })
      .where(and(eq(documents.userId, userId), eq(documents.id, id)))
      .returning();
    return row;
  }

  /**
   * Keeps an explanation unless the document was read again since; then it
   * would describe the previous reading.
   */
  async setExplanation(
    userId: string,
    id: string,
    processedAt: Date | null,
    explanation: DocumentExplanation,
  ): Promise<DocumentRow | undefined> {
    const [row] = await this.db
      .update(documents)
      .set({ explanation })
      .where(
        and(
          eq(documents.userId, userId),
          eq(documents.id, id),
          eq(documents.status, 'ready'),
          processedAt
            ? eq(documents.processedAt, processedAt)
            : isNull(documents.processedAt),
        ),
      )
      .returning();
    return row;
  }

  /** Pages cascade; agent_runs keep their metrics with document_id null. */
  async delete(userId: string, id: string): Promise<void> {
    await this.db
      .delete(documents)
      .where(and(eq(documents.userId, userId), eq(documents.id, id)));
  }
}
