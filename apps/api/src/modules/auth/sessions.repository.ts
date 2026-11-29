import { Inject, Injectable } from '@nestjs/common';
import { and, eq, lt } from 'drizzle-orm';
import { DB, type Database } from '../../db/database.module';
import { type SessionRow, sessions } from '../../db/schema';

@Injectable()
export class SessionsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async create(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<SessionRow> {
    const [row] = await this.db
      .insert(sessions)
      .values({ userId, tokenHash, expiresAt })
      .returning();
    if (!row) {
      throw new Error('Insert returned no row');
    }
    return row;
  }

  async findByTokenHash(tokenHash: string): Promise<SessionRow | undefined> {
    const [row] = await this.db
      .select()
      .from(sessions)
      .where(eq(sessions.tokenHash, tokenHash))
      .limit(1);
    return row;
  }

  async touch(
    userId: string,
    sessionId: string,
    lastSeenAt: Date,
    expiresAt: Date,
  ): Promise<void> {
    await this.db
      .update(sessions)
      .set({ lastSeenAt, expiresAt })
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));
  }

  async delete(userId: string, sessionId: string): Promise<void> {
    await this.db
      .delete(sessions)
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));
  }

  /** Housekeeping; a scheduled job will call this from Phase 1 (pg-boss). */
  async deleteExpired(now: Date): Promise<number> {
    const rows = await this.db
      .delete(sessions)
      .where(lt(sessions.expiresAt, now))
      .returning({ id: sessions.id });
    return rows.length;
  }
}
