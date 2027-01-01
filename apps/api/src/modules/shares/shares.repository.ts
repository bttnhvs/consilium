import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import { DB, type Database } from '../../db/database.module';
import {
  documents,
  type NewShareLinkRow,
  shareLinks,
  type ShareLinkRow,
} from '../../db/schema';

@Injectable()
export class SharesRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async list(userId: string): Promise<ShareLinkRow[]> {
    return this.db
      .select()
      .from(shareLinks)
      .where(eq(shareLinks.userId, userId))
      .orderBy(desc(shareLinks.createdAt));
  }

  /** Only what belongs to the user, in the order of the document list. */
  async documents(userId: string, ids: string[]) {
    if (ids.length === 0) return [];
    return this.db
      .select({
        id: documents.id,
        title: sql<string>`coalesce(${documents.title}, ${documents.originalName})`,
        docType: documents.docType,
        documentDate: documents.documentDate,
        institution: documents.institution,
      })
      .from(documents)
      .where(and(eq(documents.userId, userId), inArray(documents.id, ids)))
      .orderBy(sql`${documents.documentDate} desc nulls last`);
  }

  async insert(values: NewShareLinkRow): Promise<void> {
    await this.db.insert(shareLinks).values(values);
  }

  async revoke(
    userId: string,
    id: string,
    at: Date,
  ): Promise<{ id: string } | undefined> {
    const [row] = await this.db
      .update(shareLinks)
      .set({
        revokedAt: sql`coalesce(${shareLinks.revokedAt}, ${at.toISOString()}::timestamptz)`,
        updatedAt: at,
      })
      .where(and(eq(shareLinks.userId, userId), eq(shareLinks.id, id)))
      .returning({ id: shareLinks.id });
    return row;
  }

  /**
   * The one lookup without a user id: whoever holds the token is allowed in,
   * and the row says whose documents they are.
   */
  async findLive(
    tokenHash: string,
    now: Date,
  ): Promise<ShareLinkRow | undefined> {
    const [row] = await this.db
      .select()
      .from(shareLinks)
      .where(
        and(
          eq(shareLinks.tokenHash, tokenHash),
          isNull(shareLinks.revokedAt),
          gt(shareLinks.expiresAt, now),
        ),
      );
    return row;
  }

  async countOpening(userId: string, id: string, at: Date): Promise<void> {
    await this.db
      .update(shareLinks)
      .set({
        openedCount: sql`${shareLinks.openedCount} + 1`,
        lastOpenedAt: at,
      })
      .where(and(eq(shareLinks.userId, userId), eq(shareLinks.id, id)));
  }
}
