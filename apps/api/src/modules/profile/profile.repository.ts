import { Inject, Injectable } from '@nestjs/common';
import type {
  AllergyInput,
  ConditionInput,
  ProfileBasics,
} from '@consilium/shared';
import { and, asc, eq, isNotNull, sql } from 'drizzle-orm';
import { DB, type Database } from '../../db/database.module';
import {
  allergies,
  type AllergyRow,
  type ConditionRow,
  conditions,
  documents,
  type HealthProfileRow,
  healthProfiles,
} from '../../db/schema';
import type { DiagnosisSource } from './suggestions';

@Injectable()
export class ProfileRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async find(userId: string): Promise<HealthProfileRow | undefined> {
    const [row] = await this.db
      .select()
      .from(healthProfiles)
      .where(eq(healthProfiles.userId, userId));
    return row;
  }

  async save(userId: string, basics: ProfileBasics): Promise<void> {
    await this.db
      .insert(healthProfiles)
      .values({ ...basics, userId })
      .onConflictDoUpdate({
        target: healthProfiles.userId,
        set: { ...basics, updatedAt: new Date() },
      });
  }

  async dismiss(userId: string, key: string): Promise<void> {
    await this.db
      .insert(healthProfiles)
      .values({ userId, dismissedSuggestions: [key] })
      .onConflictDoUpdate({
        target: healthProfiles.userId,
        set: {
          dismissedSuggestions: sql`array_append(array_remove(${healthProfiles.dismissedSuggestions}, ${key}), ${key})`,
          updatedAt: new Date(),
        },
      });
  }

  /** Diagnoses read from documents, newest document first. */
  async diagnoses(userId: string): Promise<DiagnosisSource[]> {
    return this.db
      .select({
        documentId: documents.id,
        documentTitle: sql<string>`coalesce(${documents.title}, ${documents.originalName})`,
        documentDate: documents.documentDate,
        diagnoses: sql<
          DiagnosisSource['diagnoses']
        >`${documents.extraction}->'diagnoses'`,
      })
      .from(documents)
      .where(
        and(
          eq(documents.userId, userId),
          eq(documents.status, 'ready'),
          isNotNull(documents.extraction),
        ),
      )
      .orderBy(sql`${documents.documentDate} desc nulls last`);
  }

  async listConditions(userId: string): Promise<ConditionRow[]> {
    return this.db
      .select()
      .from(conditions)
      .where(eq(conditions.userId, userId))
      .orderBy(asc(conditions.status), asc(conditions.createdAt));
  }

  async addCondition(
    userId: string,
    input: ConditionInput,
  ): Promise<ConditionRow | undefined> {
    const [row] = await this.db
      .insert(conditions)
      .values({ ...input, userId })
      .returning();
    return row;
  }

  async updateCondition(
    userId: string,
    id: string,
    input: ConditionInput,
  ): Promise<ConditionRow | undefined> {
    const [row] = await this.db
      .update(conditions)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(conditions.userId, userId), eq(conditions.id, id)))
      .returning();
    return row;
  }

  async deleteCondition(userId: string, id: string): Promise<boolean> {
    const rows = await this.db
      .delete(conditions)
      .where(and(eq(conditions.userId, userId), eq(conditions.id, id)))
      .returning({ id: conditions.id });
    return rows.length > 0;
  }

  async listAllergies(userId: string): Promise<AllergyRow[]> {
    return this.db
      .select()
      .from(allergies)
      .where(eq(allergies.userId, userId))
      .orderBy(asc(allergies.createdAt));
  }

  async addAllergy(
    userId: string,
    input: AllergyInput,
  ): Promise<AllergyRow | undefined> {
    const [row] = await this.db
      .insert(allergies)
      .values({ ...input, userId })
      .returning();
    return row;
  }

  async updateAllergy(
    userId: string,
    id: string,
    input: AllergyInput,
  ): Promise<AllergyRow | undefined> {
    const [row] = await this.db
      .update(allergies)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(allergies.userId, userId), eq(allergies.id, id)))
      .returning();
    return row;
  }

  async deleteAllergy(userId: string, id: string): Promise<boolean> {
    const rows = await this.db
      .delete(allergies)
      .where(and(eq(allergies.userId, userId), eq(allergies.id, id)))
      .returning({ id: allergies.id });
    return rows.length > 0;
  }
}
