import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { DB, type Database } from '../../db/database.module';
import { type DocumentPageRow, documentPages } from '../../db/schema';

@Injectable()
export class DocumentPagesRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Replaces all pages of a document in one transaction (safe to retry). */
  async replace(
    userId: string,
    documentId: string,
    pages: { pageNo: number; text: string }[],
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .delete(documentPages)
        .where(
          and(
            eq(documentPages.userId, userId),
            eq(documentPages.documentId, documentId),
          ),
        );
      if (pages.length > 0) {
        await tx.insert(documentPages).values(
          pages.map((page) => ({
            userId,
            documentId,
            pageNo: page.pageNo,
            text: page.text,
          })),
        );
      }
    });
  }

  async list(userId: string, documentId: string): Promise<DocumentPageRow[]> {
    return this.db
      .select()
      .from(documentPages)
      .where(
        and(
          eq(documentPages.userId, userId),
          eq(documentPages.documentId, documentId),
        ),
      )
      .orderBy(asc(documentPages.pageNo));
  }
}
