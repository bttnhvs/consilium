import { Inject, Injectable } from '@nestjs/common';
import type { TimelineDocumentDto } from '@consilium/shared';
import { and, count, desc, eq, inArray, sql } from 'drizzle-orm';
import { DB, type Database } from '../../db/database.module';
import { documents, labResults } from '../../db/schema';

@Injectable()
export class TimelineRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Processed documents, newest first, undated last. */
  async documents(userId: string): Promise<TimelineDocumentDto[]> {
    const outside = this.db
      .select({
        documentId: labResults.documentId,
        count: count().as('outside_count'),
      })
      .from(labResults)
      .where(
        and(
          eq(labResults.userId, userId),
          inArray(labResults.flag, ['low', 'high', 'abnormal']),
        ),
      )
      .groupBy(labResults.documentId)
      .as('outside');
    const rows = await this.db
      .select({
        documentId: documents.id,
        date: documents.documentDate,
        title: sql<string>`coalesce(${documents.title}, ${documents.originalName})`,
        docType: documents.docType,
        specialty: documents.specialty,
        institution: documents.institution,
        summary: documents.summary,
        outOfRange: sql<number>`coalesce(${outside.count}, 0)::int`,
      })
      .from(documents)
      .leftJoin(outside, eq(outside.documentId, documents.id))
      .where(and(eq(documents.userId, userId), eq(documents.status, 'ready')))
      .orderBy(
        sql`${documents.documentDate} desc nulls last`,
        desc(documents.createdAt),
      );
    return rows.map((row) => ({ kind: 'document', ...row }));
  }
}
