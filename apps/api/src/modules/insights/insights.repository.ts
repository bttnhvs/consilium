import { Inject, Injectable } from '@nestjs/common';
import type {
  InsightPatch,
  LabInsightData,
  DigestData,
} from '@consilium/shared';
import { and, desc, eq, isNotNull, sql } from 'drizzle-orm';
import { DB, type Database } from '../../db/database.module';
import { documents, insights } from '../../db/schema';

const LISTED = 50;

@Injectable()
export class InsightsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async list(userId: string) {
    return this.db
      .select({
        insight: insights,
        title: sql<
          string | null
        >`coalesce(${documents.title}, ${documents.originalName})`,
        date: documents.documentDate,
        institution: documents.institution,
      })
      .from(insights)
      .leftJoin(
        documents,
        and(
          eq(documents.id, insights.documentId),
          eq(documents.userId, userId),
        ),
      )
      .where(eq(insights.userId, userId))
      .orderBy(desc(insights.createdAt))
      .limit(LISTED);
  }

  /** Ids of the documents that have an insight. */
  async documentIds(userId: string): Promise<string[]> {
    const rows = await this.db
      .select({ documentId: insights.documentId })
      .from(insights)
      .where(and(eq(insights.userId, userId), isNotNull(insights.documentId)));
    return rows.flatMap(({ documentId }) => documentId ?? []);
  }

  /** Writes it, or refreshes the numbers and keeps what the user did. */
  async save(
    userId: string,
    insight: {
      kind: 'labs' | 'digest';
      dedupeKey: string;
      data: LabInsightData | DigestData;
      documentId: string | null;
    },
  ): Promise<void> {
    await this.db
      .insert(insights)
      .values({ ...insight, userId })
      .onConflictDoUpdate({
        target: [insights.userId, insights.dedupeKey],
        set: { data: insight.data, updatedAt: new Date() },
      });
  }

  async remove(userId: string, dedupeKey: string): Promise<void> {
    await this.db
      .delete(insights)
      .where(
        and(eq(insights.userId, userId), eq(insights.dedupeKey, dedupeKey)),
      );
  }

  async setStatus(
    userId: string,
    id: string,
    { status }: InsightPatch,
  ): Promise<{ id: string } | undefined> {
    const [row] = await this.db
      .update(insights)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(insights.userId, userId), eq(insights.id, id)))
      .returning({ id: insights.id });
    return row;
  }
}
