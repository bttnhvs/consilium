import { Inject, Injectable } from '@nestjs/common';
import type { SymptomDto, SymptomInput } from '@consilium/shared';
import { and, desc, eq, gte } from 'drizzle-orm';
import { DB, type Database } from '../../db/database.module';
import { symptomEntries } from '../../db/schema';

const LISTED = 500;

const columns = {
  id: symptomEntries.id,
  date: symptomEntries.date,
  text: symptomEntries.text,
  severity: symptomEntries.severity,
  tags: symptomEntries.tags,
};

@Injectable()
export class SymptomsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Latest day first; `from` is the first day wanted. */
  async list(userId: string, from?: string): Promise<SymptomDto[]> {
    return this.db
      .select(columns)
      .from(symptomEntries)
      .where(
        and(
          eq(symptomEntries.userId, userId),
          from ? gte(symptomEntries.date, from) : undefined,
        ),
      )
      .orderBy(desc(symptomEntries.date), desc(symptomEntries.createdAt))
      .limit(LISTED);
  }

  async add(userId: string, input: SymptomInput): Promise<void> {
    await this.db.insert(symptomEntries).values({ ...input, userId });
  }

  async update(
    userId: string,
    id: string,
    input: SymptomInput,
  ): Promise<{ id: string } | undefined> {
    const [row] = await this.db
      .update(symptomEntries)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(symptomEntries.userId, userId), eq(symptomEntries.id, id)))
      .returning({ id: symptomEntries.id });
    return row;
  }

  async delete(
    userId: string,
    id: string,
  ): Promise<{ id: string } | undefined> {
    const [row] = await this.db
      .delete(symptomEntries)
      .where(and(eq(symptomEntries.userId, userId), eq(symptomEntries.id, id)))
      .returning({ id: symptomEntries.id });
    return row;
  }
}
